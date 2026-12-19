import json
import re
from datetime import date
from decimal import Decimal
from uuid import UUID

from rest_framework.exceptions import ValidationError

from shared.db import scalar
from tokens.constants import MAX_UINT256, REGISTER_IMPORT_ADDRESS_LENGTH
from tokens.models import (
    MemberAssociation,
    MemberInvitation,
    RegisterEntry,
    RegisterEntryKind,
    RegisterImport,
    RegisterMember,
    RegisterMemberDocumentCategory,
    RegisterMemberParticulars,
    RegisterParticularsChange,
    RegisterPosition,
    ShareRegister,
)
from tokens.services.former_holders import retention_cutoff

MEMBER_FIELDS = {"member", "name", "residential_address", "shares", "entered_on", "allotments"}
ALLOTMENT_FIELDS = {
    "allotted_on",
    "shares",
    "share_reference",
    "certificate_reference",
    "amount_paid",
    "amount_unpaid",
    "fully_paid",
    "beneficially_held",
}
FORMER_FIELDS = {"name", "residential_address", "shares", "ceased_on"}
TEXT_LIMITS = {
    "name": RegisterMemberParticulars._meta.get_field("name").max_length,
    "residential address": REGISTER_IMPORT_ADDRESS_LENGTH,
}
SHARE_DIGITS = RegisterPosition._meta.get_field("shares").max_digits
MONEY = re.compile(r"(0|[1-9][0-9]{0,17})([.][0-9]{1,2})?")


def _text(value, label):
    if not isinstance(value, str) or not value.strip():
        raise ValueError
    if len(value.strip()) > TEXT_LIMITS[label]:
        raise ValidationError(f"Each {label} in an import may have at most {TEXT_LIMITS[label]} characters.")
    return value.strip()


def _whole(value):
    if not isinstance(value, str) or not value.isdigit() or int(value) <= 0 or len(str(int(value))) > SHARE_DIGITS:
        raise ValueError
    if int(value) > MAX_UINT256:
        raise ValidationError("A share quantity cannot exceed the register limit.")
    return str(int(value))


def _day(value, as_at):
    day = date.fromisoformat(value)
    if day > as_at:
        raise ValueError
    return day.isoformat()


def _money(value):
    if not isinstance(value, str) or not MONEY.fullmatch(value):
        raise ValidationError("Enter known paid and unpaid amounts, such as 250.00, with at most two decimal places.")
    return format(Decimal(value), ".2f")


def _reference(value):
    if value is None:
        return None
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > 255:
        raise ValueError
    return value.strip()


def _allotments(rows, as_at):
    if not isinstance(rows, list) or len(rows) > 10000:
        raise ValueError
    result = []
    for row in rows:
        if not isinstance(row, dict) or set(row) != ALLOTMENT_FIELDS:
            raise ValueError
        allotted_on = _day(row["allotted_on"], as_at)
        unpaid = _money(row["amount_unpaid"])
        if type(row["fully_paid"]) is not bool or (
            row["beneficially_held"] is not None and type(row["beneficially_held"]) is not bool
        ):
            raise ValueError
        if row["fully_paid"] != (Decimal(unpaid) == 0):
            raise ValidationError("Fully-paid status must match the recorded unpaid amount.")
        result.append(
            {
                "allotted_on": allotted_on,
                "shares": _whole(row["shares"]),
                "share_reference": _reference(row["share_reference"]),
                "certificate_reference": _reference(row["certificate_reference"]),
                "amount_paid": _money(row["amount_paid"]),
                "amount_unpaid": unpaid,
                "fully_paid": row["fully_paid"],
                "beneficially_held": row["beneficially_held"],
            }
        )
    return sorted(
        result, key=lambda row: (row["allotted_on"], row["share_reference"] or "", row["certificate_reference"] or "")
    )


def document_rows(value):
    if not isinstance(value, list) or len(value) > 100:
        raise ValidationError("Choose at most 100 supporting documents for each shareholder.")
    rows = []
    try:
        for row in value:
            if (
                not isinstance(row, dict)
                or set(row) - {"evidence", "category", "snapshot"}
                or row["category"] not in RegisterMemberDocumentCategory.values
            ):
                raise ValueError
            rows.append({"evidence": str(UUID(str(row["evidence"]))), "category": row["category"]})
    except (ValueError, TypeError, KeyError, AttributeError):
        raise ValidationError("Each shareholder document needs an uploaded file and a category.") from None
    if len({row["evidence"] for row in rows}) != len(rows):
        raise ValidationError("Attach each file only once for this shareholder and share class.")
    return sorted(rows, key=lambda row: row["evidence"])


def _rows(members, former_members, as_at):
    try:
        if not isinstance(members, list) or not isinstance(former_members, list):
            raise ValueError
        current = []
        for row in members:
            if not isinstance(row, dict) or set(row) - {"documents", "identity_choice"} != MEMBER_FIELDS:
                raise ValueError
            if "identity_choice" in row and row["identity_choice"] not in ("new", "existing", "award"):
                raise ValueError
            shares = _whole(row["shares"])
            entered_on = _day(row["entered_on"], as_at)
            allotments = _allotments(row["allotments"], as_at)
            current.append(
                {
                    **({"documents": document_rows(row["documents"])} if "documents" in row else {}),
                    **({"identity_choice": row["identity_choice"]} if "identity_choice" in row else {}),
                    "member": str(UUID(str(row["member"]))),
                    "name": _text(row["name"], "name"),
                    "residential_address": _text(row["residential_address"], "residential address"),
                    "shares": shares,
                    "entered_on": entered_on,
                    "allotments": allotments,
                    "amount_paid": None,
                }
            )
        former = []
        for row in former_members:
            if not isinstance(row, dict) or set(row) != FORMER_FIELDS:
                raise ValueError
            former.append(
                {
                    "name": _text(row["name"], "name"),
                    "residential_address": _text(row["residential_address"], "residential address"),
                    "shares": _whole(row["shares"]),
                    "ceased_on": _day(row["ceased_on"], as_at),
                }
            )
    except (ValueError, TypeError, AttributeError):
        raise ValidationError(
            "Each current member needs a member ID, name, residential address, whole shares, a date entered no later "
            "than the mirror date. Optional allotment history needs dates, whole shares, references where present, "
            "paid/unpaid amounts and beneficial status; each former member needs a name, residential "
            "address, whole shares and a date ceased no later than the register date."
        ) from None
    if sum(int(row["shares"]) for row in current) > MAX_UINT256:
        raise ValidationError("The mirrored share total cannot exceed the register limit.")
    if len({row["member"] for row in current}) != len(current):
        raise ValidationError("The import names a member more than once.")
    return (
        sorted(current, key=lambda row: row["member"]),
        sorted(former, key=lambda row: (row["ceased_on"], row["name"], row["residential_address"])),
    )


def _opening(token):
    return RegisterEntry.objects.filter(register__token=token, kind=RegisterEntryKind.OPENING).first()


def _empty_opening_requirements(proposal):
    if proposal.members:
        return []
    token = proposal.token
    if proposal.correction_of_id is not None or proposal.former_members or _opening(token) is not None:
        return ["empty_opening_required"]
    return []


def _members_of(company, rows):
    if RegisterMember.objects.filter(uuid__in=[row["member"] for row in rows]).exclude(company=company).exists():
        raise ValidationError("Mapped members must belong to this company.")


def _check_former(former, opening):
    cutoff = retention_cutoff()
    for row in former:
        ceased_on = date.fromisoformat(row["ceased_on"])
        if opening is not None and ceased_on >= opening.effective_on:
            raise ValidationError(
                "Import only former members who ceased before the register's opening on "
                f"{opening.effective_on.isoformat()}."
            )
        if ceased_on < cutoff:
            raise ValidationError(
                f"Leave out former members who ceased before {cutoff.isoformat()}: the register keeps a former "
                "member for seven years from the date they ceased."
            )


def _stated(asic_issued_total, asic_member_count, current, asic_evidence):
    if asic_evidence is None and (asic_issued_total is not None or asic_member_count is not None):
        raise ValidationError("ASIC cross-check figures need their optional extract copy.")
    total = None if asic_issued_total is None else int(str(asic_issued_total))
    count = None if asic_member_count is None else int(str(asic_member_count))
    if total is not None and total != sum(int(row["shares"]) for row in current):
        raise ValidationError("The optional ASIC issued total differs from the mirrored holdings.")
    return total, count


def _correction_requirements(proposal):
    unmet = []
    token = proposal.token
    register = ShareRegister.objects.filter(token=token).first()
    latest = RegisterImport.objects.filter(token=token, status="applied").order_by("-reviewed_at", "-uuid").first()
    if latest is None or latest.pk != proposal.correction_of_id:
        unmet.append("mirror_snapshot_changed")
    if register is None or (register.sequence, register.head_hash) != (proposal.base_sequence, proposal.base_hash):
        unmet.append("register_changed")
    opening = _opening(token)
    if (
        opening is None
        or latest is None
        or not RegisterImport.objects.filter(token=token, uuid=opening.operation_id, status="applied").exists()
        or RegisterEntry.objects.filter(register__token=token)
        .exclude(kind__in=[RegisterEntryKind.OPENING, RegisterEntryKind.MIRROR_CORRECTION])
        .exists()
    ):
        unmet.append("mirror_correction_activity")
    if (
        MemberInvitation.objects.filter(company_id=token.company_id).exists()
        or MemberAssociation.objects.filter(company_id=token.company_id).exists()
        or RegisterParticularsChange.objects.filter(member__company_id=token.company_id).exists()
    ):
        unmet.append("mirror_correction_member_activity")

    return unmet


def correction_allowed(proposal):
    if proposal.status != "applied":
        return False
    register = ShareRegister.objects.filter(token_id=proposal.token_id).first()
    if register is None:
        return False
    candidate = RegisterImport(
        token=proposal.token, correction_of=proposal, base_sequence=register.sequence, base_hash=register.head_hash
    )
    return not _correction_requirements(candidate)


def _award_identities_valid(company_id, operation_id, members):
    return scalar(
        "SELECT tokens_mirror_award_identities_valid(%s, %s, %s::jsonb)",
        [company_id, operation_id, json.dumps(members)],
    )


def _member_choices_valid(company_id, members):
    known = {
        str(member.uuid): member.company_id
        for member in RegisterMember.objects.filter(uuid__in=[row["member"] for row in members])
    }
    return not any(
        (row.get("identity_choice") == "new" and row["member"] in known)
        or (row.get("identity_choice") in ("existing", "award") and known.get(row["member"]) != company_id)
        for row in members
    )
