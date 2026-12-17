import csv
import hashlib
import io
import unicodedata
from calendar import monthrange
from contextlib import contextmanager
from datetime import date, timedelta
from decimal import Decimal
from typing import NamedTuple
from uuid import UUID

from django.db import connections
from django.db.models import (
    BooleanField,
    Exists,
    F,
    Func,
    JSONField,
    OuterRef,
    Subquery,
    Value,
)
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from companies.models import CompanyType
from shared.db import atomic, current_alias
from shared.pdf import render_pdf
from shared.utils import csv_cell
from tokens.constants import (
    INSPECTION_COPY_DAYS,
    ISSUE_CERTIFICATE_MONTHS,
    NOTICE_FIGURES_DAYS,
    STATUTORY_CALENDAR,
    TRANSFER_CERTIFICATE_MONTHS,
)
from tokens.exceptions import RegisterChangeConflict, RegisterNotInitialized
from tokens.models import (
    ImportedFormerMember,
    RegisterAllotment,
    RegisterEntry,
    RegisterEntryKind,
    RegisterExport,
    RegisterExportKind,
    RegisterExportRoute,
    RegisterImport,
    RegisterMember,
    RegisterMemberCessation,
    RegisterMemberParticulars,
    RegisterPosition,
    RegisterTransfer,
    ShareRegister,
)
from tokens.models.choices import (
    IDENTITY_LABELS,
    IDENTITY_NONE,
    IDENTITY_PARTICULARS,
    HolderType,
)
from tokens.services.register_events import with_company_event_dates

ZERO = Decimal("0.00")

SOURCE_STORED = "stored"

SOURCE_LABELS = {
    SOURCE_STORED: "Stored register",
}

ISSUED_SUPPLY_ROW = "Issued supply"
LISTED_TOTAL_ROW = "Held by listed members"
FORMER_MEMBERS_HEADING = "Former members (retained under s169(7) of the Corporations Act)"
FORMER_MEMBER_HEADERS = [
    "Name",
    "Residential address",
    "Shares held on ceasing",
    "Date ceased",
    "Identity source",
    "Identity recorded at",
]
INSPECTION_COPY_HEADING = "Inspection copy under s173(3) of the Corporations Act"
REQUESTED_ON_ROW = "Requested on"
INSTRUCTION_ROW = "Company's written instruction"
RECIPIENT_ROW = "Recipient"
PRODUCED_ON_ROW = "Produced on"
LATE_ROW = f"Produced more than {INSPECTION_COPY_DAYS} days after the request"
NOTICE_FIGURES_HEADING = (
    "Figures for the company's notices of share issues and of changes to members and share structure"
)
SHARE_CLASS_ROW = "Share class"
PERIOD_FROM_ROW = "Period from"
HEAD_ROW = "To register entry"
PERIOD_ENTRIES_HEADING = "Entries in the period"
PERIOD_ENTRY_HEADERS = [
    "Entry",
    "Kind",
    "Register entry date",
    "Company event date",
    "Recorded at",
    "Corrects entry",
    "Member ID",
    "Name",
    "Shares",
    "Amount paid",
]
CLASS_HEADING = "Class at the register head"
MEMBERS_HOLDING_ROW = "Members holding shares"
TOTAL_PAID_ROW = "Total amount paid"
CHANGED_MEMBERS_HEADING = "Members changed in the period, at the register head"
CHANGED_MEMBER_HEADERS = ["Member ID", "Name", "Residential address", "Shares held", "Amount paid"]
NOT_RECORDED = "not recorded"
NOTICE_ENTRY_KINDS = (RegisterEntryKind.ISSUE, RegisterEntryKind.TRANSFER, RegisterEntryKind.CORRECTION)
CERTIFICATE_ENTRY_KINDS = (RegisterEntryKind.ISSUE, RegisterEntryKind.TRANSFER)

REGISTER_HEADERS = [
    "Member ID",
    "Name",
    "Residential address",
    "Holder type",
    "Class",
    "Shares held",
    "Percentage of issued supply",
    "Balance source",
    "Identity source",
    "Date entered",
    "Amount paid",
]

API_FIELDS = (
    "member",
    "name",
    "balance",
    "percentage",
    "source",
    "holder_type",
    "entered_on",
    "share_class",
    "identity_source",
)


class MemberIdentity(NamedTuple):

    holder_type: str
    name: str
    residential_address: str
    source: str


def member_identities(member_ids) -> dict:
    particulars = {
        record.member_id: record for record in RegisterMemberParticulars.objects.filter(member_id__in=member_ids)
    }
    return {member: _member_identity(particulars.get(member)) for member in member_ids}


def _member_identity(recorded) -> MemberIdentity:
    if recorded is None:
        return MemberIdentity(HolderType.UNIDENTIFIED.value, "", "", IDENTITY_NONE)
    return MemberIdentity(HolderType.MEMBER.value, recorded.name, recorded.residential_address, IDENTITY_PARTICULARS)


@contextmanager
def _snapshot():
    outermost = not connections[current_alias()].in_atomic_block
    with atomic():
        if outermost:
            with connections[current_alias()].cursor() as cursor:
                cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        yield


def _imported(token):
    applied = RegisterImport.objects.filter(token=token, status="applied").order_by("-reviewed_at", "-uuid").first()
    if applied is None:
        return -1, {}, None
    return applied.register_sequence, {row["member"]: row for row in applied.members}, applied


def imported_membership_dates(token, *, imported_at=None, imported=None):
    if imported is None:
        imported_at, imported, _ = _imported(token)
    if not imported:
        return {}
    balances = {member: int(row["shares"]) for member, row in imported.items()}
    dates = {member: date.fromisoformat(row["entered_on"]) for member, row in imported.items()}
    entries = RegisterEntry.objects.filter(register__token=token, sequence__gt=imported_at).order_by("sequence")
    for changes in entries.values_list("changes", flat=True):
        for change in changes:
            member = change["member"]
            if member not in balances:
                continue
            delta = int(change["shares"])
            if balances[member] == 0 and delta > 0:
                dates.pop(member, None)
            balances[member] += delta
    return dates


def _fully_paid_issues(register) -> dict:
    sources = {}
    for proposal in RegisterAllotment.objects.filter(
        token_id=register.token_id, company_id=register.company_id, status="applied"
    ).select_related("register_entry", "contribution"):
        entry = proposal.register_entry
        if (
            entry is not None
            and entry.register_id == register.pk
            and entry.operation_id == proposal.pk
            and entry.kind == RegisterEntryKind.ISSUE
            and entry.changes == [{"member": str(proposal.member), "shares": str(proposal.shares)}]
            and proposal.currency == "AUD"
            and proposal.contribution.currency == "AUD"
            and proposal.contribution.amount == proposal.consideration
        ):
            sources[entry.pk] = proposal
    return sources


def _external_amounts_paid(register, imported_at, imported):
    sources = _fully_paid_issues(register)
    if not sources:
        return {}
    amounts = {
        member: {
            "shares": int(row["shares"]),
            "paid": Decimal(row["amount_paid"]) if row["amount_paid"] is not None else None,
            "external": False,
        }
        for member, row in imported.items()
    }
    for entry in register.entries.filter(sequence__gt=imported_at).order_by("sequence"):
        for change in entry.changes:
            member = change["member"]
            state = amounts.setdefault(member, {"shares": 0, "paid": ZERO, "external": False})
            state["shares"] += int(change["shares"])
            source = sources.get(entry.pk)
            if source is not None and member == str(source.member):
                state["external"] = True
                if state["paid"] is not None:
                    state["paid"] += source.consideration
            else:
                state["paid"] = None
    return {member: state for member, state in amounts.items() if state["external"]}


def _stored_register(token):
    register = ShareRegister.objects.filter(token=token).first()
    if register is None or register.sequence == 0:
        return None
    positions = list(
        RegisterPosition.objects.filter(register=register, shares__gt=0)
        .annotate(last_entry_sequence=F("last_entry__sequence"))
        .order_by("-shares", "member_id")
    )
    people = member_identities([position.member_id for position in positions])
    imported_at, imported, applied_import = _imported(token)
    imported_dates = imported_membership_dates(token, imported_at=imported_at, imported=imported)
    external_paid = _external_amounts_paid(register, imported_at, imported)
    issued = int(register.issued_supply)
    rows = []
    for position in positions:
        member = str(position.member_id)
        person = people[position.member_id]
        entered_on = position.entered_on
        shares = int(position.shares)
        amount_paid = None
        continuing = imported.get(member) if member in imported_dates else None
        if continuing is not None:
            entered_on = imported_dates[member]
            if position.last_entry_sequence <= imported_at:
                amount_paid = None if continuing["amount_paid"] is None else Decimal(continuing["amount_paid"])
        if member in external_paid:
            backing = external_paid[member]
            amount_paid = backing["paid"] if backing["shares"] == shares else None
        rows.append(
            {
                "member": member,
                "name": person.name or None,
                "balance": str(shares),
                "percentage": round(shares / issued * 100, 2) if issued else 0,
                "source": SOURCE_STORED,
                "holder_type": person.holder_type,
                "holder_type_display": HolderType(person.holder_type).label,
                "identity_source": IDENTITY_LABELS[person.source],
                "entered_on": entered_on,
                "share_class": token.symbol,
                "residential_address": person.residential_address,
                "amount_paid": amount_paid,
            }
        )
    mirrored_former = ImportedFormerMember.objects.filter(token=token)
    if applied_import is not None and applied_import.source_reference:
        mirrored_former = mirrored_former.filter(source_import=applied_import)
    former = [
        *mirrored_former.annotate(identity_source=Value(IDENTITY_PARTICULARS)),
        *RegisterMemberCessation.objects.filter(register=register).select_related("entry__correction"),
    ]
    former.sort(key=lambda row: row.ceased_on, reverse=True)
    return {
        "rows": rows,
        "sequence": register.sequence,
        "issued_supply": issued,
        "former_members": former,
        "recorded_at": RegisterEntry.objects.filter(register=register, sequence=register.sequence)
        .values_list("created_at", flat=True)
        .get(),
    }


def stored_register(token):
    with _snapshot():
        return _stored_register(token)


def _search_entries(entries, token, search):
    if not search:
        return entries
    people = member_identities(RegisterMember.objects.filter(company_id=token.company_id).values_list("pk", flat=True))

    def folded(value):
        return "".join(
            char for char in unicodedata.normalize("NFD", value) if not unicodedata.category(char).startswith("M")
        ).lower()

    words = folded(search).split()
    members = [
        str(member) for member, person in people.items() if all(word in folded(person.name or "") for word in words)
    ]
    if not members:
        return entries.none()
    return entries.annotate(
        matches_shareholder=Func(
            F("changes"),
            Value("$[*] ? (@.member == $members[*])"),
            Value({"members": members}, output_field=JSONField()),
            function="jsonb_path_exists",
            output_field=BooleanField(),
        )
    ).filter(matches_shareholder=True)


def _certificate_entries(entries, certificate_status):
    entries = entries.filter(kind__in=CERTIFICATE_ENTRY_KINDS)
    if certificate_status == "all":
        return entries
    return entries.filter(corrected_by__isnull=certificate_status == "can_prepare")


def stored_entries(token, paginate, wanted=(), member=None, *, search="", certificate_status=None) -> list[dict]:
    entries = with_company_event_dates(RegisterEntry.objects.filter(register__token=token))
    if wanted:
        entries = entries.filter(pk__in=wanted)
    if member:
        entries = entries.filter(changes__contains=[{"member": str(member)}])
    with _snapshot():
        entries = entries.annotate(
            corrected_by=Subquery(RegisterEntry.objects.filter(corrects=OuterRef("pk")).values("pk"))
        )
        entries = _search_entries(entries, token, search)
        if certificate_status is not None:
            entries = _certificate_entries(entries, certificate_status)
        entries = paginate(entries.order_by("-sequence"))
        people = member_identities(sorted({UUID(change["member"]) for entry in entries for change in entry.changes}))
    return [
        {
            "uuid": entry.pk,
            "sequence": entry.sequence,
            "kind": entry.kind,
            "effective_on": entry.effective_on,
            "company_event_on": entry.company_event_on,
            "recorded_at": entry.created_at,
            "changes": [
                {
                    "member": change["member"],
                    "name": people[UUID(change["member"])].name or None,
                    "shares": change["shares"],
                }
                for change in entry.changes
            ],
            "corrects": entry.corrects_id,
            "corrected_by": entry.corrected_by,
        }
        for entry in entries
    ]


def api_holders(rows) -> list[dict]:
    return [{field: row[field] for field in API_FIELDS} for row in rows]


def _summary_rows(register) -> list[list]:
    return [
        [ISSUED_SUPPLY_ROW, str(register["issued_supply"])],
        [LISTED_TOTAL_ROW, str(sum(int(row["balance"]) for row in register["rows"]))],
    ]


def _opened_register(token):
    register = stored_register(token)
    if register is None:
        raise RegisterNotInitialized()
    return register


def _sheet(register) -> list[list]:
    return (
        [_csv_row(row) for row in register["rows"]]
        + [[]]
        + _summary_rows(register)
        + former_member_rows(register["former_members"])
    )


def _record_export(token, requested_by, register, kind, **request):
    RegisterExport.objects.create(
        token=token,
        requested_by_id=requested_by.pk,
        kind=kind,
        register_sequence=register["sequence"],
        member_rows=len(register["rows"]),
        former_rows=len(register["former_members"]),
        **request,
    )


def _inspection_source(token):
    register = _opened_register(token)
    rows = [REGISTER_HEADERS, *_sheet(register)]
    sheet = io.StringIO()
    csv.writer(sheet).writerows(rows)
    source = f"{token.pk}/{register['sequence']}\n".encode() + sheet.getvalue().encode()
    return register, rows, hashlib.sha256(source).hexdigest()


def inspection_copy_preview(token):
    register, _, digest = _inspection_source(token)
    return {"token": token.pk, "register_sequence": register["sequence"], "source_digest": digest}


def prepare_inspection_copy(
    token, requested_by, *, instruction, requested_on, recipient, produced_through, source_digest=None
) -> bytes:
    produced_on = timezone.localdate(timezone=STATUTORY_CALENDAR)
    if requested_on > produced_on:
        raise ValidationError("The request date cannot be in the future.")
    register, rows, digest = _inspection_source(token)
    if source_digest is not None and source_digest != digest:
        raise RegisterChangeConflict("The register changed. Refresh the inspection copy before preparing it.")
    late = produced_on - requested_on > timedelta(days=INSPECTION_COPY_DAYS)
    sheet = io.StringIO()
    csv.writer(sheet).writerows(
        [
            *rows,
            [],
            [INSPECTION_COPY_HEADING],
            [REQUESTED_ON_ROW, requested_on.isoformat()],
            [INSTRUCTION_ROW, csv_cell(instruction)],
            [RECIPIENT_ROW, csv_cell(recipient)],
            [PRODUCED_ON_ROW, produced_on.isoformat()],
            [LATE_ROW, "yes" if late else "no"],
        ]
    )
    content = sheet.getvalue().encode()
    _record_export(
        token,
        requested_by,
        register,
        RegisterExportKind.INSPECTION_COPY,
        digest=hashlib.sha256(content).hexdigest(),
        instruction=instruction,
        requested_on=requested_on,
        recipient=recipient,
        produced_through=produced_through,
        late=late,
    )
    return content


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


def _paid_or_not_recorded(amount) -> str:
    return NOT_RECORDED if amount is None else f"{amount:.2f}"


def _period_entry_rows(entry, people, fully_paid) -> list[list]:
    corrects = "" if entry.corrects_id is None else entry.corrects.sequence
    allotment = fully_paid.get(entry.pk)
    rows = []
    for change in entry.changes:
        member, shares = UUID(change["member"]), int(change["shares"])
        paid = ""
        if entry.kind == RegisterEntryKind.ISSUE:
            paid = _paid_or_not_recorded(allotment.consideration if allotment else None)
        rows.append(
            [
                entry.sequence,
                entry.get_kind_display(),
                entry.effective_on.isoformat(),
                entry.company_event_on.isoformat() if entry.company_event_on else NOT_RECORDED,
                entry.created_at.isoformat(),
                corrects,
                member,
                people[member].name,
                shares,
                paid,
            ]
        )
    return rows


def _changed_member_row(member, person, current) -> list:
    _, name, residential_address, _ = person
    if current is None:
        return [member, name, residential_address, 0, NOT_RECORDED]
    return [
        member,
        name,
        residential_address,
        current["balance"],
        _paid_or_not_recorded(current["amount_paid"]),
    ]


def prepare_notice_figures(token, requested_by, *, period_from, instruction) -> tuple[bytes, int]:
    produced_on = timezone.localdate(timezone=STATUTORY_CALENDAR)
    if period_from > produced_on:
        raise ValidationError("The period cannot start in the future.")
    with _snapshot():
        register = _stored_register(token)
        if register is None:
            raise RegisterNotInitialized()
        entries = list(
            with_company_event_dates(
                RegisterEntry.objects.filter(
                    register__token=token, kind__in=NOTICE_ENTRY_KINDS, effective_on__gte=period_from
                )
            )
            .select_related("corrects")
            .order_by("sequence")
        )
        changed = sorted({UUID(change["member"]) for entry in entries for change in entry.changes})
        people = member_identities(changed)
        current = {UUID(row["member"]): row for row in register["rows"]}
        paid = [row["amount_paid"] for row in register["rows"]]
        fully_paid = _fully_paid_issues(ShareRegister.objects.get(token=token))
        rows = [
            [NOTICE_FIGURES_HEADING],
            [SHARE_CLASS_ROW, f"{token.name} ({token.symbol})"],
            [PERIOD_FROM_ROW, period_from.isoformat()],
            [HEAD_ROW, register["sequence"]],
            [INSTRUCTION_ROW, instruction],
            [PRODUCED_ON_ROW, produced_on.isoformat()],
            [],
            [PERIOD_ENTRIES_HEADING],
            PERIOD_ENTRY_HEADERS,
            *(row for entry in entries for row in _period_entry_rows(entry, people, fully_paid)),
            [],
            [CLASS_HEADING],
            [ISSUED_SUPPLY_ROW, register["issued_supply"]],
            [MEMBERS_HOLDING_ROW, len(register["rows"])],
            [TOTAL_PAID_ROW, _paid_or_not_recorded(None if None in paid else sum(paid, ZERO))],
            [],
            [CHANGED_MEMBERS_HEADING],
            CHANGED_MEMBER_HEADERS,
            *(_changed_member_row(member, people[member], current.get(member)) for member in changed),
        ]
    sheet = io.StringIO()
    csv.writer(sheet).writerows([value if isinstance(value, int) else csv_cell(value) for value in row] for row in rows)
    content = sheet.getvalue().encode()
    RegisterExport.objects.create(
        token=token,
        requested_by_id=requested_by.pk,
        kind=RegisterExportKind.NOTICE_FIGURES,
        register_sequence=register["sequence"],
        member_rows=len(changed),
        former_rows=0,
        produced_through=RegisterExportRoute.ADMIN,
        digest=hashlib.sha256(content).hexdigest(),
        instruction=instruction,
        period_from=period_from,
    )
    return content, register["sequence"]


def months_after(day, months) -> date:
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))


def _certificate_due_on(entry) -> date | None:
    if entry.kind == RegisterEntryKind.ISSUE:
        if entry.company_date_required and entry.company_event_on is None:
            return None
        return months_after(entry.effective_on, ISSUE_CERTIFICATE_MONTHS)
    lodged_on = getattr(entry, "direct_lodged_on", None)
    return months_after(entry.effective_on if lodged_on is None else lodged_on, TRANSFER_CERTIFICATE_MONTHS)


def _outputs_of(entry) -> list[tuple]:
    outputs = []
    if not entry.certified:
        outputs.append((RegisterExportKind.CERTIFICATE, _certificate_due_on(entry)))
    if not entry.noticed and (
        entry.kind == RegisterEntryKind.ISSUE or entry.register.token.company.company_type == CompanyType.PROPRIETARY
    ):
        outputs.append(
            (
                RegisterExportKind.NOTICE_FIGURES,
                (
                    None
                    if entry.company_date_required and entry.company_event_on is None
                    else entry.effective_on + timedelta(days=NOTICE_FIGURES_DAYS)
                ),
            )
        )
    return outputs


def outputs_due(company=None) -> list[dict]:
    today = timezone.localdate(timezone=STATUTORY_CALENDAR)
    exports = RegisterExport.objects.filter(token_id=OuterRef("register__token_id"))
    entries = with_company_event_dates(
        RegisterEntry.objects.filter(kind__in=CERTIFICATE_ENTRY_KINDS, correction__isnull=True)
    )
    if company is not None:
        entries = entries.filter(register__company=company)
    with _snapshot():
        entries = list(
            entries.annotate(
                certified=Exists(
                    exports.filter(kind=RegisterExportKind.CERTIFICATE, register_sequence=OuterRef("sequence"))
                ),
                noticed=Exists(
                    exports.filter(
                        kind=RegisterExportKind.NOTICE_FIGURES,
                        period_from__lte=OuterRef("effective_on"),
                        register_sequence__gte=OuterRef("sequence"),
                    )
                ),
                direct_lodged_on=Subquery(
                    RegisterTransfer.objects.filter(register_entry_id=OuterRef("uuid"), status="applied").values(
                        "lodged_on"
                    )
                ),
            )
            .exclude(certified=True, noticed=True)
            .select_related("register__token__company")
        )
    due = [
        {
            "token": entry.register.token,
            "sequence": entry.sequence,
            "kind": RegisterEntryKind(entry.kind),
            "effective_on": entry.effective_on,
            "company_event_on": entry.company_event_on,
            "output": output,
            "due_on": due_on,
            "overdue": None if due_on is None else due_on < today,
        }
        for entry in entries
        for output, due_on in _outputs_of(entry)
    ]
    return sorted(
        due,
        key=lambda item: (
            item["due_on"] is None,
            item["due_on"] or date.max,
            item["token"].company.name,
            item["token"].symbol,
            item["sequence"],
        ),
    )


def former_identity_label(source) -> str:
    return IDENTITY_LABELS.get(source, source)


def former_member_rows(members) -> list[list]:
    rows = [
        [
            csv_cell(row.name),
            csv_cell(row.residential_address),
            csv_cell(str(row.shares_at_cessation)),
            csv_cell(row.ceased_on.isoformat()),
            csv_cell(former_identity_label(row.identity_source)),
            csv_cell(row.created_at.isoformat()),
        ]
        for row in members
    ]
    return [[], [FORMER_MEMBERS_HEADING], FORMER_MEMBER_HEADERS, *rows]


def _csv_row(row) -> list:
    return [
        csv_cell(value)
        for value in (
            row["member"],
            row["name"] or "",
            row["residential_address"],
            row["holder_type_display"],
            row["share_class"],
            row["balance"],
            f"{row['percentage']}%",
            SOURCE_LABELS[row["source"]],
            row["identity_source"],
            row["entered_on"].isoformat(),
            "" if row["amount_paid"] is None else f"{row['amount_paid']:.2f}",
        )
    ]
