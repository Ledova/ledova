import logging
from datetime import timedelta

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db.models import F, OuterRef, Subquery
from django.db.models.functions import Coalesce
from django.utils import timezone

from tokens.models import (
    ImportedFormerMember,
    RegisterAward,
    RegisterExport,
    RegisterMemberCessation,
    RegisterMemberParticulars,
    RegisterPosition,
)

logger = logging.getLogger(__name__)


MINIMUM_RETENTION_DAYS = 2557


def retention_cutoff(now=None):
    days = settings.FORMER_MEMBER_RETENTION_DAYS
    if days < MINIMUM_RETENTION_DAYS:
        raise ImproperlyConfigured("Former-member retention cannot be shorter than 2557 days.")
    return (now or timezone.now()).date() - timedelta(days=days)


def purge_imported_former_members(now=None) -> int:
    cutoff = retention_cutoff(now)
    removed, _ = ImportedFormerMember.objects.filter(ceased_on__lt=cutoff).delete()
    if removed:
        logger.info(f"Removed {removed} imported former-member records that passed the seven-year clock")
    return removed


def purge_member_particulars(now=None) -> int:
    cutoff = retention_cutoff(now)
    last_held = (
        _positions_with_exit().filter(member_id=OuterRef("member_id")).order_by("-left_on").values("left_on")[:1]
    )
    expired = list(
        RegisterMemberParticulars.objects.exclude(
            member_id__in=RegisterPosition.objects.filter(shares__gt=0).values("member_id")
        )
        .exclude(member_id__in=RegisterAward.objects.values("member"))
        .annotate(left_on=Subquery(last_held))
        .filter(left_on__lt=cutoff)
        .values_list("pk", flat=True)
    )
    removed, _ = RegisterMemberParticulars.objects.filter(pk__in=expired).delete()
    if removed:
        logger.info(f"Removed {removed} member particulars that passed the seven-year clock after the last holding")
    return removed


def _positions_with_exit():
    ceased = RegisterMemberCessation.objects.filter(
        member_id=OuterRef("member_id"), entry_id=OuterRef("last_entry_id")
    ).values("ceased_on")[:1]
    return RegisterPosition.objects.filter(shares=0).annotate(
        left_on=Coalesce(Subquery(ceased), F("last_entry__effective_on"))
    )


def member_left_on(member_id):
    return (
        _positions_with_exit()
        .filter(member_id=member_id)
        .order_by("-left_on")
        .values_list("left_on", flat=True)
        .first()
    )


def purge_member_cessations(now=None) -> int:
    expired = RegisterMemberCessation.objects.filter(ceased_on__lt=retention_cutoff(now)).exclude(
        member_id__in=RegisterPosition.objects.filter(shares__gt=0).values("member_id")
    )
    removed, _ = expired.delete()
    if removed:
        logger.info(f"Removed {removed} ledger cessation records that passed the seven-year clock")
    return removed


def purge_register_exports(now=None) -> int:
    cutoff = retention_cutoff(now)
    removed, _ = RegisterExport.objects.filter(created_at__date__lt=cutoff).delete()
    if removed:
        logger.info(f"Removed {removed} register export records that passed the seven-year clock")
    return removed
