from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from companies.models import Company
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
    "address_line_1",
    "address_line_2",
    "city",
    "state",
    "postcode",
    "country",
    "description",
    "industry",
    "founded_year",
    "share_ownership_with_members",
}


def update_company(company, changes, *, actor):
    with company_operation(actor, company.pk, "edit"), registered_acn_conflicts(), atomic():
        get_object_or_404(Company.objects.select_for_update(), pk=company.pk)
        current, current_actor, profile = lock_company_actor(actor, company.pk)
        require_company_administration(current, current_actor, profile)
        return _update_company(current, changes, current_actor)


def _update_company(current, changes, actor):
    forbidden = changes.keys() - EDITABLE_FIELDS
    if forbidden:
        raise ValidationError({field: "Use the explicit company review action." for field in sorted(forbidden)})
    changes = {field: value for field, value in changes.items() if getattr(current, field) != value}
    if "share_ownership_with_members" in changes:
        _require_admin(actor, current.pk)
    if "acn" in changes:
        changes["acn"] = checked_acn(changes["acn"])
    if "abn" in changes:
        changes["abn"] = checked_abn(changes["abn"])
    for field, value in changes.items():
        setattr(current, field, value)
    if current.abn and not abn_carries_acn(current.abn, current.acn):
        raise ValidationError({"abn": ABN_DOES_NOT_CARRY_ACN})
    fields = [*changes, "updated_at"]
    if "share_ownership_with_members" in changes:
        current.ownership_sharing_changed_by = actor
        current.ownership_sharing_changed_at = timezone.now()
        fields.extend(["ownership_sharing_changed_by", "ownership_sharing_changed_at"])
    if changes.keys() & REVIEWED_FIELDS:
        current.lifecycle_revision += 1
        fields.append("lifecycle_revision")
    if changes:
        current.save(update_fields=fields)
        if "share_ownership_with_members" in changes:
            current.refresh_from_db(fields=["ownership_sharing_changed_by", "ownership_sharing_changed_at"])
    return current
