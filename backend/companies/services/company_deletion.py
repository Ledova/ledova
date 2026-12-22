from collections import deque

from django.apps import apps
from django.contrib.admin.models import LogEntry
from django.db import DatabaseError, connections
from django.db.models import Q
from django.utils import timezone
from procrastinate.contrib.django.models import ProcrastinateJob
from rest_framework.exceptions import PermissionDenied, ValidationError

from companies.models import (
    CompanyAppointment,
    CompanyCapability,
    CompanyDisposal,
    DeletionScope,
)
from companies.services.administration import (
    company_operation,
    lock_company_actor,
    require_company_administration,
)
from shared.db import atomic, current_alias, scalar
from shared.services.orphaned_files import _walk
from shared.storage import private_file_fields, private_storage

COMPANY_MODELS = (
    "CompanySignupTermsAcceptance",
    "CompanyAppointment",
    "CompanyAuthorityRequest",
    "CompanyTeamInvitation",
)
REGISTER_MODELS = (
    "RegisterMember",
    "ShareRegister",
    "RegisterAgreement",
    "RegisterContribution",
    "RegisterAllotment",
    "RegisterAward",
    "RegisterAwardVesting",
    "RegisterAwardEnd",
    "RegisterAwardVestingReversal",
    "RegisterEvidence",
    "RegisterGrant",
    "RegisterImport",
    "RegisterMemberDocument",
    "RegisterParticularsChange",
    "RegisterPersonRegistration",
    "RegisterTransfer",
    "RegisterMemberCessation",
    "MemberInvitation",
    "MemberAssociation",
    "ShareToken",
)
RELATED_MODELS = {
    "companies.CompanyAppointmentRevocation": "appointment__company_id",
    "companies.CompanyAuthorityRequestWithdrawal": "request__company_id",
    "tokens.ClassDetailsRevision": "token__company_id",
    "tokens.ClassRightsRevision": "token__company_id",
    "tokens.RegisterEntry": "register__company_id",
    "tokens.RegisterPosition": "register__company_id",
    "tokens.RegisterExport": "token__company_id",
    "tokens.RegisterMemberParticulars": "member__company_id",
    "tokens.ImportedFormerMember": "token__company_id",
    "tokens.MemberAssociationRevocation": "association__company_id",
    **{
        f"tokens.{model}Decision": f"{relation}__company_id"
        for model, relation in (
            ("RegisterAllotment", "register_allotment"),
            ("RegisterGrant", "register_grant"),
            ("RegisterImport", "register_import"),
            ("RegisterTransfer", "register_transfer"),
        )
    },
}
SCOPES = {
    "companies.Company": "pk",
    **{f"companies.{model}": "company_id" for model in COMPANY_MODELS},
    **{f"tokens.{model}": "company_id" for model in REGISTER_MODELS},
    **RELATED_MODELS,
}
SENDING = "Member notifications are still being sent. Try again in a minute."
EXPIRED = "Your appointment ended before the delete finished, so nothing was deleted."
NOT_SUPPORTED = "Some of this company's records can't be deleted here yet. Contact hello@ledova.io."
STAFF_ONLY = "Only a current superuser can delete the company of an account being closed."
SHARED = "Someone else also administers {company}. Close their account first, or ask them to delete the company."
DETACHED = "tokens_registermemberparticulars#detach"
RECHAIN = "tokens_shareregister#rechain"
NOTIFY = "users.tasks.notifications.send_push_notification"


def reverse_relations(model):
    return [
        field
        for field in model._meta.get_fields(include_hidden=True)
        if field.auto_created and not field.concrete and field.is_relation
    ]


def refuse_unlisted_relations(model, selected, allowed):
    for related in reverse_relations(model):
        if (
            related.related_model not in allowed
            and related.related_model._base_manager.filter(**{f"{related.field.attname}__in": selected}).exists()
        ):
            raise ValidationError(NOT_SUPPORTED)


def related_rows(rows, allowed, error, *, exclude=(), detached=None, detached_target=None, alias=None):
    alias = alias or current_alias()
    queue = deque(owner for owner in rows if owner not in exclude)
    while queue:
        owner = queue.popleft()
        selected = [row["uuid"] for row in rows[owner]]
        for related in reverse_relations(owner):
            target = related.related_model
            found = list(
                target._base_manager.using(alias)
                .filter(**{f"{related.field.attname}__in": selected})
                .order_by("pk")
                .select_for_update()
                .values()
            )
            if target is detached_target and not related.many_to_many:
                for row in found:
                    detached[row["uuid"]].add(related.field.column)
                continue
            known = {row["uuid"] for row in rows.get(target, [])}
            extra = [row for row in found if row["uuid"] not in known]
            if not extra:
                continue
            if related.many_to_many or target not in allowed:
                raise ValidationError(error)
            rows.setdefault(target, []).extend(extra)
            queue.append(target)


def follow_ups(rows, notified=None, alias=None):
    notified = notified or (lambda data: Q(pk__in=[]))
    alias = alias or current_alias()
    notifications = apps.get_model("users.Notification")
    rows[notifications] = list(
        notifications.objects.using(alias).filter(notified("data")).order_by("pk").select_for_update().values()
    )
    audit = Q(pk__in=[])
    for model, records in rows.items():
        if records:
            audit |= Q(
                content_type__app_label=model._meta.app_label,
                content_type__model=model._meta.model_name,
                object_id__in=[str(row[model._meta.pk.attname]) for row in records],
            )
    rows[LogEntry] = list(LogEntry.objects.using(alias).filter(audit).order_by("pk").select_for_update().values())
    try:
        rows[ProcrastinateJob] = list(
            ProcrastinateJob.objects.using(alias)
            .filter(Q(task_name=NOTIFY) & notified("args__data"))
            .order_by("pk")
            .select_for_update(nowait=True)
            .values()
        )
    except DatabaseError as error:
        raise ValidationError(SENDING) from error
    if any(row["status"] == "doing" for row in rows[ProcrastinateJob]):
        raise ValidationError(SENDING)
    return rows


def _company_rows(company):
    rows = {
        apps.get_model(label): list(
            apps.get_model(label)
            ._base_manager.filter(**{scope: company.pk})
            .order_by("pk")
            .select_for_update()
            .values()
        )
        for label, scope in SCOPES.items()
    }
    for model, records in rows.items():
        refuse_unlisted_relations(model, [row[model._meta.pk.attname] for row in records], rows)
    associations = [str(row["uuid"]) for row in rows[apps.get_model("tokens.MemberAssociation")]]
    return follow_ups(rows, lambda data: Q(**{f"{data}__record__in": associations}))


def stored_files(rows, prefix=None, alias=None):
    alias = alias or current_alias()
    files = set(_walk(private_storage(), prefix.rstrip("/"))) if prefix else set()
    for model, field in private_file_fields():
        files.update(row[field] for row in rows.get(model, []) if row.get(field))
    kept = set()
    for model, field in private_file_fields():
        selected = [row[model._meta.pk.attname] for row in rows.get(model, [])]
        kept.update(
            model._base_manager.using(alias)
            .filter(**{f"{field}__in": files})
            .exclude(pk__in=selected)
            .values_list(field, flat=True)
        )
    if prefix and kept:
        raise ValidationError(NOT_SUPPORTED)
    return sorted(
        name for name in files - kept if (prefix is None or name.startswith(prefix)) and ".." not in name.split("/")
    )


def remove(
    *, company_id, actor_id, appointment_id, scope, rows, detached=None, rechain=None, expires_at=None, alias=None
):
    alias = alias or current_alias()
    quote = connections[alias].ops.quote_name
    transaction_id = scalar("SELECT txid_current()", using=alias)
    manifest = {
        model._meta.db_table: [str(row[model._meta.pk.attname]) for row in records] for model, records in rows.items()
    }
    if detached:
        manifest[DETACHED] = sorted(str(identifier) for identifier in detached)
    if rechain:
        manifest[RECHAIN] = [str(rechain)]
    receipt = CompanyDisposal.objects.using(alias).create(
        company_id=company_id,
        scope=scope,
        actor_id=actor_id,
        appointment_id=appointment_id,
        manifest=manifest,
        transaction_id=transaction_id,
    )
    with connections[alias].cursor() as cursor:
        cursor.execute("SELECT set_config('app.company_disposal', %s, true)", [str(receipt.pk)])
        cursor.execute("SET CONSTRAINTS ALL DEFERRED")
        for identifier, fields in sorted((detached or {}).items()):
            cleared = ", ".join(f"{quote(field)} = NULL" for field in sorted(fields))
            cursor.execute(
                f"UPDATE tokens_registermemberparticulars SET {cleared}, updated_at = clock_timestamp() "
                "WHERE uuid = %s",
                [identifier],
            )
        for model, records in reversed(rows.items()):
            identifiers = [row[model._meta.pk.attname] for row in records]
            if identifiers:
                cursor.execute(
                    f"DELETE FROM {quote(model._meta.db_table)} WHERE {quote(model._meta.pk.column)} = ANY(%s)",
                    [identifiers],
                )
        cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
        cursor.execute("SELECT clock_timestamp()")
        receipt.database_disposed_at = cursor.fetchone()[0]
    if expires_at is not None and expires_at <= receipt.database_disposed_at:
        raise ValidationError(EXPIRED)
    receipt.manifest = {}
    receipt.save(using=alias, update_fields=["database_disposed_at", "manifest", "updated_at"])
    return receipt


def discard(files):
    for name in files:
        try:
            private_storage().delete(name)
        except Exception:
            continue


def current_appointment(actor, company_id, capabilities):
    appointments = CompanyAppointment.objects.current_for(actor, company_id, at=timezone.now()).holding_any(
        capabilities
    )
    return appointments.order_by("uuid").values_list("pk", "expires_at").first() or (None, None)


def _remove_company(company, actor, appointment=None, expires_at=None):
    rows = _company_rows(company)
    files = stored_files(rows, prefix=f"companies/{company.pk}/")
    receipt = remove(
        company_id=company.pk,
        actor_id=actor.pk,
        appointment_id=appointment,
        scope=DeletionScope.COMPANY,
        rows=rows,
        expires_at=expires_at,
    )
    return receipt, files


def delete_company(*, actor, company_id):
    with company_operation(actor, company_id, "company_delete"), atomic(durable=True):
        company, current_actor, profile = lock_company_actor(actor, company_id)
        require_company_administration(company, current_actor, profile)
        appointment, expires_at = current_appointment(current_actor, company.pk, [CompanyCapability.ADMIN])
        receipt, files = _remove_company(company, current_actor, appointment, expires_at)
    discard(files)
    return receipt


def other_administrators(company):
    return (
        CompanyAppointment.objects.current(at=timezone.now())
        .filter(company=company)
        .exclude(appointee_id=company.owner_id)
        .holding_any([CompanyCapability.ADMIN])
    )


def delete_closed_account_company(*, staff, owner, company_id, recheck):
    with company_operation(staff, company_id, "company_delete"), atomic(durable=True):
        company, current_staff, _profile = lock_company_actor(staff, company_id)
        if not current_staff.is_active or not current_staff.is_superuser or company.owner_id != owner.pk:
            raise PermissionDenied(STAFF_ONLY)
        recheck()
        if other_administrators(company).exists():
            raise ValidationError(SHARED.format(company=company.name))
        receipt, files = _remove_company(company, current_staff)
    discard(files)
    return receipt
