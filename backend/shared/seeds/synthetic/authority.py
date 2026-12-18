from uuid import uuid4

from companies.models import CompanyAppointment, CompanyCapability
from companies.services.authority import (
    SIGNUP_DECLARATION_VERSION,
    admit_authority_request,
)
from companies.services.authority_requests import submit_authority_request
from shared.db import use_operator


def owner_appointment(company):
    with use_operator():
        existing = CompanyAppointment.objects.filter(company=company, request__isnull=False).first()
    if existing is not None:
        return existing
    proposal, _ = submit_authority_request(
        requester=company.owner,
        company_id=company.pk,
        idempotency_key=uuid4(),
        requested_capabilities=[CompanyCapability.ADMIN],
        delegatable_capabilities=list(CompanyCapability.values),
    )
    return admit_authority_request(
        requester=company.owner,
        request_id=proposal.pk,
        declaration_version=SIGNUP_DECLARATION_VERSION,
        accept_declaration=True,
    ).appointment
