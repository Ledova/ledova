from django.utils import timezone
from rest_framework.exceptions import ValidationError

from companies.constants import COMPANY_ADDRESS_FIELDS
from companies.services.administration import (
    company_operation,
    lock_company_actor,
    require_company_administration,
)
from companies.services.team import _require_admin
from companies.validators import (
    ABN_DOES_NOT_CARRY_ACN,
    abn_carries_acn,
    checked_abn,
    checked_acn,
    registered_acn_conflicts,
)
from shared.db import atomic

IDENTIFIERS = frozenset({"acn", "abn", "company_type"})
DECLARATION_FIELDS = frozenset({"declarant_name", "board_resolution_reference"})
REVIEWED_FIELDS = IDENTIFIERS | DECLARATION_FIELDS | {"name"}
EDITABLE_FIELDS = REVIEWED_FIELDS | {
    "trading_name",
    "phone",
    *COMPANY_ADDRESS_FIELDS,
    "description",
    "industry",
    "founded_year",
    "share_ownership_with_members",
}


def update_company(company, changes, *, actor):
    with company_operation(actor, company.pk, "edit"), registered_acn_conflicts(), atomic():
        current, current_actor, profile = lock_company_actor(actor, company.pk)
        require_company_administration(current, current_actor, profile)
        forbidden = changes.keys() - EDITABLE_FIELDS
        if forbidden:
            raise ValidationError({field: "Use the explicit company review action." for field in sorted(forbidden)})
        changes = {field: value for field, value in changes.items() if getattr(current, field) != value}
        sharing = "share_ownership_with_members" in changes
        if sharing:
            _require_admin(current_actor, current.pk)
        if "acn" in changes:
            changes["acn"] = checked_acn(changes["acn"])
        if "abn" in changes:
            changes["abn"] = checked_abn(changes["abn"])
        for field, value in changes.items():
            setattr(current, field, value)
        if current.abn and not abn_carries_acn(current.abn, current.acn):
            raise ValidationError({"abn": ABN_DOES_NOT_CARRY_ACN})
        fields = [*changes, "updated_at"]
        if sharing:
            current.ownership_sharing_changed_by = current_actor
            current.ownership_sharing_changed_at = timezone.now()
            fields.extend(["ownership_sharing_changed_by", "ownership_sharing_changed_at"])
        if changes.keys() & REVIEWED_FIELDS:
            current.lifecycle_revision += 1
            fields.append("lifecycle_revision")
        if changes:
            current.save(update_fields=fields)
            if sharing:
                current.refresh_from_db(fields=["ownership_sharing_changed_by", "ownership_sharing_changed_at"])
        return current
