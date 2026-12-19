from datetime import date
from uuid import UUID

from django.core.files.base import ContentFile
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from tokens.exceptions import RegisterChangeConflict, save_new
from tokens.models import (
    ImportedFormerMember,
    RegisterEntry,
    RegisterEntryKind,
    RegisterEvidenceKind,
    RegisterImport,
    RegisterImportDecision,
    RegisterMember,
    RegisterMemberParticulars,
    RegisterPosition,
    ShareRegister,
    ShareToken,
)
from tokens.services import register_import_rows
from tokens.services.former_holders import retention_cutoff
from tokens.services.member_events import current_associations
from tokens.services.register import imported_membership_dates
from tokens.services.register_authority import preparing_register
from tokens.services.register_decisions import DecisionFamily, decide, preview
from tokens.services.register_events import create_member, record_entry
from tokens.services.register_evidence import (
    discard,
    evidence_snapshot,
    matching_bytes,
    optional_evidence_bytes,
)
from tokens.services.register_import_rows import (
    _award_identities_valid,
    _check_former,
    _correction_requirements,
    _empty_opening_requirements,
    _member_choices_valid,
    _members_of,
    _opening,
    _rows,
    _stated,
)
from tokens.services.register_member_documents import (
    check_import_documents,
    deleted_import_documents,
    link_import_documents,
    retain_import_documents,
)
from tokens.services.register_particulars import _particulars_sources

EVIDENCE_REFUSAL = "Choose a document you uploaded for this company, or name the original company records."

ALLOTMENT_FIELDS = register_import_rows.ALLOTMENT_FIELDS
FORMER_FIELDS = register_import_rows.FORMER_FIELDS
MAX_UINT256 = register_import_rows.MAX_UINT256
MEMBER_FIELDS = register_import_rows.MEMBER_FIELDS
MONEY = register_import_rows.MONEY
REGISTER_IMPORT_ADDRESS_LENGTH = register_import_rows.REGISTER_IMPORT_ADDRESS_LENGTH
SHARE_DIGITS = register_import_rows.SHARE_DIGITS
TEXT_LIMITS = register_import_rows.TEXT_LIMITS
_allotments = register_import_rows._allotments
_day = register_import_rows._day
_money = register_import_rows._money
_reference = register_import_rows._reference
_text = register_import_rows._text
_whole = register_import_rows._whole
correction_allowed = register_import_rows.correction_allowed


def prepare_import(
    *,
    actor,
    operation_id,
    appointment,
    token_id,
    source_reference,
    source_confirmed,
    as_at,
    members,
    former_members,
    reason,
    correction_of=None,
    register_evidence=None,
    asic_evidence=None,
    asic_issued_total=None,
    asic_member_count=None,
):
    try:
        operation_id, appointment, token_id = (UUID(str(value)) for value in (operation_id, appointment, token_id))
        register_evidence = None if register_evidence is None else UUID(str(register_evidence))
        asic_evidence = None if asic_evidence is None else UUID(str(asic_evidence))
        correction_of = None if correction_of is None else UUID(str(correction_of))
        as_at = date.fromisoformat(str(as_at))
    except (ValueError, TypeError, AttributeError):
        raise ValidationError("Mirror references must be UUIDs and the mirror date an ISO date.") from None
    if as_at > timezone.localdate():
        raise ValidationError("The mirror date cannot be in the future.")
    if (
        source_confirmed is not True
        or not isinstance(source_reference, str)
        or not source_reference.strip()
        or len(source_reference.strip()) > 255
        or not isinstance(reason, str)
        or not reason.strip()
        or len(reason.strip()) > 1000
    ):
        raise ValidationError(
            "Confirm the original company records, name their reference and explain the setup or correction."
        )
    source_reference, reason = source_reference.strip(), reason.strip()
    current, former = _rows(members, former_members, as_at)
    total, count = _stated(asic_issued_total, asic_member_count, current, asic_evidence)
    values = {
        "authority": "company_records",
        "approving_director": "",
        "authority_reference": source_reference,
        "source_reference": source_reference,
        "source_confirmed": True,
        "reason": reason,
    }
    proposal = None
    try:
        with preparing_register(actor, token_id, appointment, "register_import_prepare", lock=False) as prepared:
            company, current_actor, profile, source, token = prepared
            if not _award_identities_valid(company.pk, operation_id, current):
                raise ValidationError(
                    "An award recipient must retain their exact company, name and residential address."
                )
            retain_import_documents(current, company, token, current_actor)
            expected = {
                **values,
                "company_id": company.pk,
                "token_id": token.pk,
                "as_at": as_at,
                "members": current,
                "former_members": former,
                "correction_of_id": correction_of,
                "register_evidence_id": register_evidence,
                "asic_evidence_id": asic_evidence,
                "asic_issued_total": total,
                "asic_member_count": count,
                "preparing_appointment_id": source.pk,
                "submitted_by_id": current_actor.pk,
            }
            existing = RegisterImport.objects.filter(pk=operation_id).first()
            if existing is not None:
                retained_members = [{**row, "amount_paid": None} for row in existing.members]
                if retained_members != current or any(
                    getattr(existing, key) != value for key, value in expected.items() if key != "members"
                ):
                    raise RegisterChangeConflict()
                return existing, False
            if not _member_choices_valid(company.pk, current):
                raise ValidationError("The shareholder choice no longer matches the company's records.")
            unmet = _empty_opening_requirements(
                RegisterImport(token=token, members=current, former_members=former, correction_of_id=correction_of)
            )
            if unmet:
                raise ValidationError({"unmet_requirements": unmet})
            opening = _opening(token)
            base_sequence, base_hash = None, ""
            if correction_of is not None:
                prior = RegisterImport.objects.filter(
                    pk=correction_of, company=company, token=token, status="applied"
                ).first()
                if prior is None:
                    raise NotFound("Confirmed mirror snapshot not found.")
                register = ShareRegister.objects.select_for_update().get(token=token)
                base_sequence, base_hash = register.sequence, register.head_hash
                candidate = RegisterImport(
                    token=token, correction_of=prior, base_sequence=base_sequence, base_hash=base_hash
                )
                if _correction_requirements(candidate):
                    raise ValidationError("Correct only the latest opening mirror before later share activity.")
                if as_at < prior.as_at:
                    raise ValidationError("A correction cannot precede the mirror snapshot it corrects.")
                _members_of(company, current)
            else:
                if RegisterImport.objects.filter(token=token, status="applied").exists():
                    raise ValidationError("This share class already has an applied import, and a class takes only one.")
                if opening is None:
                    _members_of(company, current)
                else:
                    known = set(
                        RegisterMember.objects.filter(
                            company=company, uuid__in=[row["member"] for row in current]
                        ).values_list("uuid", flat=True)
                    )
                    if {row["member"] for row in current} != {str(member) for member in known}:
                        raise ValidationError("Every imported member must already be a member of this company.")
            _check_former(former, None if correction_of is not None else opening)
            register_copy, register_raw = optional_evidence_bytes(
                register_evidence, RegisterEvidenceKind.SHARE_REGISTER, company, current_actor, EVIDENCE_REFUSAL
            )
            asic_copy, asic_raw = optional_evidence_bytes(
                asic_evidence, RegisterEvidenceKind.ASIC_EXTRACT, company, current_actor, EVIDENCE_REFUSAL
            )
            proposal = RegisterImport(
                uuid=operation_id,
                base_sequence=base_sequence,
                base_hash=base_hash,
                evidence_fingerprint="" if register_copy is None else register_copy.sha256,
                evidence_snapshot=None if register_copy is None else evidence_snapshot(register_copy),
                asic_fingerprint="" if asic_copy is None else asic_copy.sha256,
                asic_snapshot=None if asic_copy is None else evidence_snapshot(asic_copy),
                **expected,
            )
            if register_raw is not None:
                proposal.file.save("register.bin", ContentFile(register_raw), save=False)
            if asic_raw is not None:
                proposal.asic_file.save("asic.bin", ContentFile(asic_raw), save=False)
            save_new(proposal)
            return proposal, True
    except BaseException:
        if proposal is not None:
            discard(proposal.file, proposal.asic_file)
        raise


def _holdings(token_id):
    return {
        str(position.member_id): position
        for position in RegisterPosition.objects.filter(register__token_id=token_id, shares__gt=0)
    }


def _comparison(proposal):
    stored = _holdings(proposal.token_id)
    member_dates = imported_membership_dates(proposal.token)
    members = {row["member"]: row for row in proposal.members}
    return [
        {
            "member": member,
            "imported": int(members[member]["shares"]) if member in members else None,
            "stored": int(stored[member].shares) if member in stored else None,
            "entered_on": member_dates.get(member, stored[member].entered_on) if member in stored else None,
            "name": members.get(member, {}).get("name"),
            "imported_entered_on": members.get(member, {}).get("entered_on"),
        }
        for member in sorted(set(stored) | set(members))
    ]


def _open(proposal, token, actor):
    register, _ = ShareRegister.objects.get_or_create(token=token, defaults={"company_id": token.company_id})
    if RegisterEntry.objects.filter(register=register).exists():
        raise ValidationError("This share class already has a stored register.")
    for row in proposal.members:
        create_member(company_id=token.company_id, member_id=row["member"])
    record_entry(
        register_id=register.pk,
        operation_id=proposal.pk,
        kind=RegisterEntryKind.OPENING,
        changes=[{"member": row["member"], "shares": row["shares"]} for row in proposal.members],
        effective_on=proposal.as_at,
        recorded_by=actor,
    )


def _effect_requirements(proposal):
    unmet = _empty_opening_requirements(proposal)
    if not _member_choices_valid(proposal.company_id, proposal.members):
        unmet.append("member_identity_changed")
    if not _award_identities_valid(proposal.company_id, proposal.pk, proposal.members):
        unmet.append("award_recipient_identity_changed")
    try:
        check_import_documents(proposal)
        if proposal.register_evidence_id is not None:
            matching_bytes(proposal.file, proposal.evidence_snapshot["file_size"], proposal.evidence_fingerprint)
        if proposal.asic_evidence_id is not None:
            matching_bytes(proposal.asic_file, proposal.asic_snapshot["file_size"], proposal.asic_fingerprint)
    except ValidationError:
        unmet.append("evidence_unavailable")
    if deleted_import_documents(proposal):
        unmet.append("document_deleted")
    token = proposal.token
    if proposal.correction_of_id is not None:
        unmet.extend(_correction_requirements(proposal))
    elif RegisterImport.objects.filter(token=token, status="applied").exists():
        unmet.append("class_has_applied_import")
    opening = _opening(token)
    if (
        opening is not None
        and proposal.correction_of_id is None
        and any(row["imported"] != row["stored"] for row in _comparison(proposal))
    ):
        unmet.append("holdings_differ")
    cutoff = retention_cutoff()
    for row in proposal.former_members:
        ceased_on = date.fromisoformat(row["ceased_on"])
        if proposal.correction_of_id is None and opening is not None and ceased_on >= opening.effective_on:
            unmet.append("former_member_after_opening")
        if ceased_on < cutoff:
            unmet.append("former_member_before_retention")
    return unmet


def _details(proposal):
    register = ShareRegister.objects.filter(token_id=proposal.token_id).first()
    imported_total = sum(int(row["shares"]) for row in proposal.members)
    return {
        "opens_register": _opening(proposal.token) is None,
        "correction_of": proposal.correction_of_id,
        "correction_allowed": (
            not _correction_requirements(proposal) if proposal.correction_of_id is not None else False
        ),
        "source_reference": proposal.source_reference,
        "register_sequence": register.sequence if register is not None else 0,
        "comparison": _comparison(proposal),
        "stated_total": None if proposal.asic_issued_total is None else str(proposal.asic_issued_total),
        "stated_member_count": proposal.asic_member_count,
        "imported_total": str(imported_total),
        "imported_member_count": len(proposal.members),
    }


def _lock(proposal):
    token = ShareToken.objects.select_for_update().get(pk=proposal.token_id)
    list(ShareRegister.objects.select_for_update().filter(token=token).values_list("uuid", flat=True))
    return RegisterImport.objects.select_for_update().get(pk=proposal.pk)


def _apply(proposal, actor, decision):
    token = proposal.token
    if _opening(token) is None:
        _open(proposal, token, actor)
    elif proposal.correction_of_id is not None:
        held = _holdings(token.pk)
        replacement = {row["member"]: int(row["shares"]) for row in proposal.members}
        changes = [
            {
                "member": member,
                "shares": str(replacement.get(member, 0) - int(held[member].shares if member in held else 0)),
            }
            for member in sorted(set(replacement) | set(held))
            if replacement.get(member, 0) != int(held[member].shares if member in held else 0)
        ]
        for row in proposal.members:
            create_member(company_id=token.company_id, member_id=row["member"])
        if changes:
            record_entry(
                register_id=token.stored_register.pk,
                operation_id=proposal.pk,
                kind=RegisterEntryKind.MIRROR_CORRECTION,
                changes=changes,
                effective_on=proposal.as_at,
                recorded_by=actor,
            )
    imported = [row["member"] for row in proposal.members]
    kept = {
        str(member)
        for member in RegisterMemberParticulars.objects.filter(
            member_id__in=imported, as_at__gt=proposal.as_at
        ).values_list("member_id", flat=True)
    } | {
        str(member)
        for member in current_associations(company_id=token.company_id, member__in=imported).values_list(
            "member", flat=True
        )
    }
    for row in proposal.members:
        if row["member"] in kept:
            continue
        RegisterMemberParticulars.objects.update_or_create(
            member_id=row["member"],
            defaults={
                "name": row["name"],
                "residential_address": row["residential_address"],
                "as_at": proposal.as_at,
                **_particulars_sources(source_import=proposal),
            },
        )
    ImportedFormerMember.objects.bulk_create(
        ImportedFormerMember(
            token=token,
            name=row["name"],
            residential_address=row["residential_address"],
            shares_at_cessation=row["shares"],
            ceased_on=row["ceased_on"],
            source_import=proposal,
        )
        for row in proposal.former_members
    )
    link_import_documents(proposal, actor, decision.appointment)
    proposal.status = "applied"
    proposal.register_sequence = ShareRegister.objects.get(token=token).sequence
    proposal.reviewed_by = actor
    proposal.reviewed_at = decision.decided_at
    proposal.save(update_fields=["status", "register_sequence", "reviewed_by", "reviewed_at", "updated_at"])


IMPORTS = DecisionFamily(
    model=RegisterImport,
    decision_model=RegisterImportDecision,
    field="register_import",
    operation="register_import",
    approved_function="tokens_register_import_approved",
    digest_function="tokens_register_import_decision_digest",
    effect_requirements=_effect_requirements,
    lock=_lock,
    apply=_apply,
)


def preview_import_decision(*, import_id, reason="", **arguments):
    return preview(IMPORTS, _details, proposal_id=import_id, reason=reason, **arguments)


def decide_import(*, import_id, reason="", **arguments):
    return decide(IMPORTS, proposal_id=import_id, reason=reason, **arguments)
