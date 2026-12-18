import unicodedata
from calendar import monthrange
from contextlib import contextmanager
from datetime import date
from decimal import Decimal
from typing import NamedTuple
from uuid import UUID

from django.db import connections
from django.db.models import BooleanField, F, Func, JSONField, OuterRef, Subquery, Value

from shared.db import atomic, current_alias
from shared.utils import csv_cell
from tokens.models import (
    ImportedFormerMember,
    RegisterAllotment,
    RegisterEntry,
    RegisterEntryKind,
    RegisterImport,
    RegisterMember,
    RegisterMemberCessation,
    RegisterMemberParticulars,
    RegisterPosition,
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

INSTRUCTION_ROW = "Company's written instruction"
PRODUCED_ON_ROW = "Produced on"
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


def _sheet(register) -> list[list]:
    return (
        [_csv_row(row) for row in register["rows"]]
        + [[]]
        + _summary_rows(register)
        + former_member_rows(register["former_members"])
    )


def months_after(day, months) -> date:
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))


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
