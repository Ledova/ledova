import hashlib
from uuid import UUID

from django.template.loader import render_to_string
from rest_framework.exceptions import ValidationError

from shared.pdf import render_pdf
from tokens.exceptions import RegisterChangeConflict
from tokens.models import (
    RegisterEntry,
    RegisterExport,
    RegisterExportKind,
    RegisterExportRoute,
)
from tokens.services.register import (
    CERTIFICATE_ENTRY_KINDS,
    ZERO,
    _fully_paid_issues,
    _snapshot,
    member_identities,
)
from tokens.services.register_authority import (
    current_register_reader,
    register_output_access,
    register_reader_appointment,
)
from tokens.services.register_events import with_company_event_dates


def _holdings_after(entry, members) -> dict:
    held = dict.fromkeys(members, 0)
    for changes in RegisterEntry.objects.filter(
        register_id=entry.register_id, sequence__lte=entry.sequence
    ).values_list("changes", flat=True):
        for change in changes:
            member = UUID(change["member"])
            if member in held:
                held[member] += int(change["shares"])
    return held


def _certificate_amounts(entry) -> dict:
    allotment = _fully_paid_issues(entry.register).get(entry.pk)
    if allotment is None:
        return {"amount_paid": None, "amount_unpaid": None}
    return {"amount_paid": f"{allotment.consideration:.2f}", "amount_unpaid": f"{ZERO:.2f}"}


def _certificate_pages(entry) -> list[dict]:
    moved = {UUID(change["member"]): int(change["shares"]) for change in entry.changes}
    held = _holdings_after(entry, moved)
    parties = [(member, shares, False) for member, shares in moved.items() if shares > 0]
    parties += [(member, held[member], True) for member, shares in moved.items() if shares < 0 and held[member]]
    people = member_identities([member for member, _, _ in parties])
    amounts = _certificate_amounts(entry)
    pages = []
    for index, (member, shares, balance) in enumerate(parties, 1):
        number = f"{entry.sequence}-{index}"
        _, name, residential_address, _ = people[member]
        if not name.strip() or not residential_address.strip():
            raise ValidationError(
                f"Certificate {number} cannot be prepared: member {member} is not identified by a name and "
                "residential address."
            )
        pages.append(
            {
                "number": number,
                "name": name,
                "residential_address": residential_address,
                "shares": shares,
                "holding": held[member],
                "balance": balance,
                **amounts,
            }
        )
    return pages


def _certificate_pdf(token, entry, pages) -> bytes:
    entry = with_company_event_dates(RegisterEntry.objects.filter(pk=entry.pk)).get()
    return render_pdf(
        render_to_string(
            "tokens/share_certificate.html",
            {"company": token.company, "token": token, "entry": entry, **page},
        )
        for page in pages
    )


def _certificate_source(token, sequence):
    entry = RegisterEntry.objects.select_related("register").filter(register__token=token, sequence=sequence).first()
    if entry is None:
        raise ValidationError(f"This share class's register has no entry {sequence}.")
    if entry.kind not in CERTIFICATE_ENTRY_KINDS:
        raise ValidationError(f"Entry {sequence} is not an issue or a transfer, so it has no certificate.")
    reversed_by = RegisterEntry.objects.filter(corrects=entry).values_list("sequence", flat=True).first()
    if reversed_by is not None:
        raise ValidationError(
            f"Entry {sequence} was reversed by correction entry {reversed_by}, so it has no certificate."
        )
    pages = _certificate_pages(entry)
    if not 1 <= len(pages) <= 2:
        raise ValidationError("This entry does not produce one or two supported certificate pages.")
    content = _certificate_pdf(token, entry, pages)
    source = f"{token.pk}/{entry.pk}/{entry.register.sequence}\n".encode() + content
    return entry, content, len(pages), hashlib.sha256(source).hexdigest()


def certificate_preview(token, *, sequence):
    with _snapshot():
        entry, _, page_count, digest = _certificate_source(token, sequence)
    return {
        "token": token.pk,
        "entry": entry.pk,
        "sequence": entry.sequence,
        "register_sequence": entry.register.sequence,
        "page_count": page_count,
        "source_digest": digest,
    }


def prepare_certificate(token, requested_by, *, sequence, instruction="", source_digest=None) -> bytes:
    with _snapshot():
        entry, content, page_count, digest = _certificate_source(token, sequence)
        if source_digest is not None and source_digest != digest:
            raise RegisterChangeConflict(
                "The register or certificate particulars changed. Refresh the certificate before preparing it."
            )
    RegisterExport.objects.create(
        token=token,
        requested_by_id=requested_by.pk,
        kind=RegisterExportKind.CERTIFICATE,
        register_sequence=entry.sequence,
        member_rows=page_count,
        former_rows=0,
        produced_through=RegisterExportRoute.COMPANY,
        digest=hashlib.sha256(content).hexdigest(),
        instruction=instruction
        or f"Unsigned certificate requested for ledger entry {entry.pk} (sequence {entry.sequence}).",
    )
    return content


def preview_company_certificate(*, actor, token, sequence):
    with register_output_access(actor, token, "register_certificate") as (company, actor, profile, token):
        appointment = current_register_reader(company, actor, profile)
        preview = {**certificate_preview(token, sequence=sequence), "appointment": appointment.pk}
        register_reader_appointment(company, actor, profile, appointment.pk)
        return preview


def prepare_company_certificate(*, actor, token, appointment, sequence, source_digest, instruction=""):
    with register_output_access(actor, token, "register_certificate") as (company, actor, profile, token):
        register_reader_appointment(company, actor, profile, appointment)
        content = prepare_certificate(
            token, actor, sequence=sequence, instruction=instruction, source_digest=source_digest
        )
        register_reader_appointment(company, actor, profile, appointment)
        return content
