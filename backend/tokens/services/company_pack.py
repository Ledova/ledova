import csv
import hashlib
import io
import json
import logging
import zipfile
from datetime import timezone as utc_zone
from decimal import Decimal
from tempfile import SpooledTemporaryFile
from uuid import UUID

from django.db.models.expressions import RawSQL
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from companies.models import Company
from companies.services.administration import company_operation
from shared.db import atomic
from tokens.constants import COMPANY_PACK_SPOOL_BYTES
from tokens.exceptions import RegisterIntegrityError
from tokens.models import (
    ClassDetailsRevision,
    ClassRightsRevision,
    RegisterAgreement,
    RegisterAllotment,
    RegisterAward,
    RegisterAwardEnd,
    RegisterAwardVesting,
    RegisterAwardVestingReversal,
    RegisterContribution,
    RegisterEntry,
    RegisterExport,
    RegisterExportKind,
    RegisterExportRoute,
    RegisterGrant,
    RegisterTransfer,
    ShareRegister,
    ShareToken,
)
from tokens.services import company_pack_documents as documents
from tokens.services import company_pack_history as history
from tokens.services import company_pack_mandates as mandates
from tokens.services.register import (
    REGISTER_HEADERS,
    _sheet,
    _snapshot,
    _stored_register,
    outputs_due,
)
from tokens.services.register_events import with_company_event_dates
from users.models import UserProfile

logger = logging.getLogger(__name__)

PACK_FORMAT = "ledova-company-pack"
PACK_VERSION = 2
MANIFEST = "manifest.json"
README = "README.md"
ARCHIVE_EPOCH = (1980, 1, 1, 0, 0, 0)
EMPTY_HEAD = "0" * 64
PREIMAGE = RawSQL("tokens_register_entry_preimage(tokens_registerentry)", [])


def _plain(item):
    if hasattr(item, "isoformat"):
        return item.isoformat()
    if isinstance(item, (UUID, Decimal)):
        return str(item)
    raise TypeError(f"A {type(item).__name__} value is not written into a company pack.")


def _json(value) -> bytes:
    return (
        json.dumps(
            value,
            indent=2,
            sort_keys=True,
            ensure_ascii=False,
            default=_plain,
        )
        + "\n"
    ).encode()


def _digest(content) -> str:
    return hashlib.sha256(content).hexdigest()


def _company(company) -> dict:
    owner = UserProfile.objects.filter(user_id=company.owner_id).values_list("full_name", flat=True).first()
    return {
        "uuid": company.pk,
        "name": company.name,
        "trading_name": company.trading_name,
        "type": company.company_type,
        "acn": company.acn,
        "abn": company.abn,
        "status": company.status,
        "phone": company.phone,
        "address": {
            "line_1": company.address_line_1,
            "line_2": company.address_line_2,
            "city": company.city,
            "state": company.state,
            "postcode": company.postcode,
            "country": company.country,
        },
        "owner_name": owner or "",
        "declarant_name": company.declarant_name,
        "board_resolution_reference": company.board_resolution_reference,
    }


def _entry(token, entry) -> dict:
    if _digest(entry.preimage.encode()) != entry.entry_hash:
        logger.error("Register entry %s of share class %s does not match its hash", entry.pk, token.pk)
        raise RegisterIntegrityError(
            f"Entry {entry.sequence} of {token.symbol}'s register does not match its hash, so no pack was produced. "
            "Run the register integrity verifier for this share class before producing a pack."
        )
    return {
        "sequence": entry.sequence,
        "uuid": entry.pk,
        "register": entry.register_id,
        "operation_id": entry.operation_id,
        "kind": entry.kind,
        "effective_on": entry.effective_on,
        "company_event_on": entry.company_event_on,
        "changes": entry.changes,
        "corrects": entry.corrects_id,
        "previous_hash": entry.previous_hash,
        "created_at": entry.created_at.astimezone(utc_zone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
        "entry_hash": entry.entry_hash,
        "preimage": entry.preimage,
    }


def _share_class(company, token, outputs) -> dict:
    register = ShareRegister.objects.filter(token=token).first()
    stored = _stored_register(token)
    entries = (
        []
        if register is None
        else [
            _entry(token, entry)
            for entry in with_company_event_dates(RegisterEntry.objects.filter(register=register))
            .annotate(preimage=PREIMAGE)
            .order_by("sequence")
        ]
    )
    folder = f"classes/{token.pk}"
    authority = history.authority_records(company, token)
    former = history.former_members(stored)
    due = history.due(outputs, token)
    files = {
        f"{folder}/class.json": _json(
            {
                "uuid": token.pk,
                "name": token.name,
                "symbol": token.symbol,
                "type": token.token_type,
                "authorised_shares": token.total_supply,
                "transferable": token.is_transferable,
                "register": (
                    None
                    if register is None
                    else {
                        "uuid": register.pk,
                        "sequence": register.sequence,
                        "head_hash": register.head_hash,
                        "issued_supply": str(int(register.issued_supply)),
                    }
                ),
            }
        ),
        f"{folder}/class_details_history.json": _json(
            list(
                ClassDetailsRevision.objects.filter(token=token)
                .order_by("revision")
                .values(
                    "uuid",
                    "revision",
                    "before",
                    "after",
                    "recorded_by_id",
                    "recorded_by_name",
                    "appointment_id",
                    "created_at",
                )
            )
        ),
        f"{folder}/class_rights.json": _json(
            list(
                ClassRightsRevision.objects.filter(token=token)
                .order_by("revision")
                .values(
                    "uuid",
                    "revision",
                    "summary",
                    "document_reference",
                    "attributes",
                    "effective_date",
                    "documents",
                    "recorded_by_id",
                    "recorded_by_name",
                    "appointment_id",
                    "idempotency_key",
                    "created_at",
                )
            )
        ),
        f"{folder}/entries.json": _json(entries),
        f"{folder}/authority.json": _json(history.authority(authority)),
        f"{folder}/former_members.json": _json(former),
        f"{folder}/due.json": _json(due),
    }
    if stored is not None:
        sheet = io.StringIO()
        csv.writer(sheet).writerows([REGISTER_HEADERS, *_sheet(stored)])
        files[f"{folder}/register.csv"] = sheet.getvalue().encode()
    return {
        "token": token,
        "files": files,
        "sequence": 0 if register is None else register.sequence,
        "head_hash": EMPTY_HEAD if register is None else register.head_hash,
        "member_rows": 0 if stored is None else len(stored["rows"]),
        "former_rows": 0 if stored is None else len(stored["former_members"]),
        "former": former,
        "due": due,
        "evidence": [record for records in authority.values() for record in records],
    }


def _member(path):
    member = zipfile.ZipInfo(path, date_time=ARCHIVE_EPOCH)
    member.compress_type = zipfile.ZIP_DEFLATED
    member.external_attr = 0o644 << 16
    return member


def _archive(files, stored, manifest):
    archive = SpooledTemporaryFile(max_size=COMPANY_PACK_SPOOL_BYTES)
    listed = []
    try:
        with zipfile.ZipFile(archive, "w") as bundle:
            for path in sorted({*files, *stored}):
                if path in files:
                    bundle.writestr(_member(path), files[path])
                    size, digest = len(files[path]), _digest(files[path])
                else:
                    with bundle.open(_member(path), "w") as target:
                        size, digest = documents.carry(stored[path], target)
                listed.append({"path": path, "size": size, "sha256": digest})
            manifest = _json({**manifest, "files": listed})
            bundle.writestr(_member(MANIFEST), manifest)
        archive.seek(0)
    except BaseException:
        archive.close()
        raise
    return archive, manifest


def _record(classes, requested_by, digest, instruction, recipient, produced_through):
    with atomic():
        RegisterExport.objects.bulk_create(
            RegisterExport(
                token=share_class["token"],
                requested_by_id=requested_by.pk,
                kind=RegisterExportKind.COMPANY_PACK,
                register_sequence=share_class["sequence"],
                member_rows=share_class["member_rows"],
                former_rows=share_class["former_rows"],
                digest=digest,
                instruction=instruction,
                recipient=recipient,
                produced_through=produced_through,
            )
            for share_class in classes
        )


def _build_company_pack(company, *, instruction, recipient, validate_contents=None):
    with _snapshot():
        as_at = timezone.now().astimezone(utc_zone.utc)
        company = Company.objects.get(pk=company.pk)
        tokens = list(ShareToken.objects.filter(company=company).order_by("symbol", "uuid"))
        if not tokens:
            raise ValidationError("This company has no share classes, so there is no register to put in a pack.")
        outputs = outputs_due(company=company)
        classes = [_share_class(company, token, outputs) for token in tokens]
        record = _company(company)
        changes = history.particulars_change_records(company)
        particulars_changes = history.particulars_changes(changes)
        member_documents, member_files = documents.member_documents(company)
        class_documents, class_files = documents.class_documents(company)
        copies = documents.evidence([*changes, *(item for share_class in classes for item in share_class["evidence"])])
        mandate_source = mandates.section(company)
        mandate_records = _json(mandate_source)
        source_records = [
            record
            for model in (
                RegisterAward,
                RegisterAwardEnd,
                RegisterAwardVestingReversal,
                RegisterAwardVesting,
                RegisterAgreement,
                RegisterContribution,
                RegisterAllotment,
                RegisterGrant,
                RegisterTransfer,
            )
            for record in model.objects.filter(company=company).order_by("created_at", "uuid")
        ]
        copies.update(documents.retained_sources(source_records))
        if validate_contents is not None:
            validate_contents(company, classes)
    stored = {**copies, **member_files, **class_files}
    documents.within_ceiling(company, stored)
    files = {
        "company.json": _json(record),
        "company_mandates.json": mandate_records,
        "particulars_changes.json": _json(particulars_changes),
        "member_documents.json": _json(member_documents),
        "class_documents.json": _json(class_documents),
    }
    for share_class in classes:
        files.update(share_class["files"])
    files[README] = render_to_string(
        "tokens/company_pack_readme.md",
        {
            "company": company,
            "as_at": as_at.isoformat(),
            "instruction": instruction,
            "recipient": recipient,
            "classes": classes,
            "copies": len(copies),
            "former": any(share_class["former"] for share_class in classes),
            "due": any(share_class["due"] for share_class in classes),
        },
    ).encode()
    archive, manifest = _archive(
        files,
        stored,
        {
            "format": PACK_FORMAT,
            "version": PACK_VERSION,
            "company": {"uuid": company.pk, "name": company.name, "acn": company.acn},
            "as_at": as_at,
            "instruction": instruction,
            "recipient": recipient,
            "registers": [
                {
                    "class": share_class["token"].pk,
                    "symbol": share_class["token"].symbol,
                    "sequence": share_class["sequence"],
                    "head_hash": share_class["head_hash"],
                }
                for share_class in classes
            ],
        },
    )
    digest = _digest(manifest)
    return archive, f"company-pack-{company.acn}-{as_at:%Y%m%dT%H%M%SZ}.zip", classes, digest


def produce_company_pack(company, requested_by, *, instruction, recipient):
    archive, filename, classes, digest = _build_company_pack(company, instruction=instruction, recipient=recipient)
    try:
        with company_operation(requested_by, company.pk, "company_pack_admin"):
            _record(classes, requested_by, digest, instruction, recipient, RegisterExportRoute.ADMIN)
    except BaseException:
        archive.close()
        raise
    return archive, filename
