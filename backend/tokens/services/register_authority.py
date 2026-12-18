from contextlib import contextmanager

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied

from companies.models import REGISTER_READERS, CompanyAppointment, CompanyCapability
from companies.services.administration import company_operation, lock_company_actor
from companies.services.authority_requests import _requester_principal
from companies.services.company_deletion import current_appointment
from shared.db import atomic, use_operator
from tokens.models import ShareRegister, ShareToken

APPOINTMENT_NOT_FOUND = "Company appointment not found or no longer effective."


def preparer_appointment(current, company_id, refusal):
    appointment, expires_at = current_appointment(
        current, company_id, [CompanyCapability.ADMIN, CompanyCapability.PREPARE]
    )
    if appointment is None:
        raise NotFound(refusal)
    return appointment, expires_at


def _company_id(actor, queryset, value, detail):
    with use_operator(), _requester_principal(actor.pk):
        company_id = queryset.filter(pk=value).values_list("company_id", flat=True).first()
    if company_id is None:
        raise NotFound(detail)
    return company_id


def require_register_company(actor, company_id, capabilities=REGISTER_READERS):
    if actor is None or not actor.is_authenticated:
        raise PermissionDenied("An authenticated company actor is required.")
    with use_operator(), _requester_principal(actor.pk):
        if not (
            CompanyAppointment.objects.current_for(actor, company_id, at=timezone.now())
            .holding_any(capabilities)
            .exists()
        ):
            raise NotFound(APPOINTMENT_NOT_FOUND)


def readable_token_company_id(actor, token_id):
    return _company_id(actor, ShareToken.objects.register_readable_by(actor), token_id, "Share class not found.")


@contextmanager
def register_command(actor, company_id, operation):
    with company_operation(actor, company_id, operation), atomic(durable=True):
        yield lock_company_actor(actor, company_id)


def register_appointment(company, actor, profile, appointment_id, capability=None):
    if profile is None:
        raise NotFound(APPOINTMENT_NOT_FOUND)
    appointments = CompanyAppointment.objects.current_for(actor, company.pk, at=timezone.now()).filter(
        pk=appointment_id, appointee_profile=profile
    )
    if capability is not None:
        appointments = appointments.holding_any([CompanyCapability.ADMIN, capability])
    appointment = appointments.first()
    if appointment is None:
        raise NotFound(APPOINTMENT_NOT_FOUND)
    return appointment


def holds(appointment, capability):
    return bool({CompanyCapability.ADMIN, capability} & set(appointment.capabilities))


@contextmanager
def register_output_access(actor, token, operation):
    with register_command(actor, token.company_id, operation) as (company, actor, profile):
        token = get_object_or_404(ShareToken.objects.select_for_update(), pk=token.pk, company=company)
        list(ShareRegister.objects.select_for_update().filter(token=token).values_list("pk", flat=True))
        yield company, actor, profile, token


@contextmanager
def preparing_register(actor, token_id, appointment, operation, lock=True):
    company_id = _company_id(actor, ShareToken.objects.filter(pk=token_id), token_id, "Share class not found.")
    with register_command(actor, company_id, operation) as (company, current_actor, profile):
        source = register_appointment(company, current_actor, profile, appointment, CompanyCapability.PREPARE)
        token = ShareToken.objects.select_for_update().filter(pk=token_id, company=company).first()
        if token is None:
            raise NotFound("Share class not found.")
        if lock:
            list(ShareRegister.objects.select_for_update().filter(token=token).values_list("uuid", flat=True))
        yield company, current_actor, profile, source, token


def register_reader_appointment(company, actor, profile, appointment_id):
    appointment = register_appointment(company, actor, profile, appointment_id)
    if not set(REGISTER_READERS) & set(appointment.capabilities):
        raise NotFound(APPOINTMENT_NOT_FOUND)
    return appointment


def current_register_reader(company, actor, profile):
    appointment = (
        CompanyAppointment.objects.current_for(actor, company.pk, at=timezone.now())
        .holding_any(REGISTER_READERS)
        .order_by("uuid")
        .first()
    )
    if appointment is None:
        raise NotFound(APPOINTMENT_NOT_FOUND)
    return register_reader_appointment(company, actor, profile, appointment.pk)
