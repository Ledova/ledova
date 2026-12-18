import csv
import hashlib
import io
from datetime import date, timedelta
from uuid import UUID

from django.db.models import Exists, OuterRef, Subquery
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from companies.models import CompanyType
from shared.utils import csv_cell
from tokens.constants import (
    ISSUE_CERTIFICATE_MONTHS,
    NOTICE_FIGURES_DAYS,
    STATUTORY_CALENDAR,
    TRANSFER_CERTIFICATE_MONTHS,
)
from tokens.exceptions import RegisterNotInitialized
from tokens.models import (
    RegisterEntry,
    RegisterEntryKind,
    RegisterExport,
    RegisterExportKind,
    RegisterExportRoute,
    RegisterTransfer,
    ShareRegister,
)
from tokens.services.register import (
    CERTIFICATE_ENTRY_KINDS,
    INSTRUCTION_ROW,
    ISSUED_SUPPLY_ROW,
    PRODUCED_ON_ROW,
    ZERO,
    _fully_paid_issues,
    _snapshot,
    _stored_register,
    member_identities,
    months_after,
)
from tokens.services.register_events import with_company_event_dates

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
