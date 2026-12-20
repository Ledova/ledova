import io
import tempfile
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from pypdf import PdfWriter

from companies.models import Company, CompanyCapability
from companies.services.authority import (
    DECLARATION_VERSION,
    SIGNUP_DECLARATION_VERSION,
    admit_authority_request,
)
from companies.services.authority_requests import submit_authority_request
from companies.services.team import accept_team_invitation, issue_team_invitation
from shared.db import use_migrate, use_operator
from tokens.models import RegisterEvidenceKind, RegisterMember, ShareToken
from tokens.services.register_evidence import retain_register_evidence
from tokens.services.register_imports import (
    decide_import,
    prepare_import,
    preview_import_decision,
)
from users.services.setup import ensure_defaults

PASSWORD = "synthetic-core-password-123"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "private": {"BACKEND": "shared.storage.PrivateMediaStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}


def pdf_bytes():
    document = PdfWriter()
    document.add_blank_page(595, 842)
    result = io.BytesIO()
    document.write(result)
    return result.getvalue()


def person(label):
    with use_operator():
        user = get_user_model().objects.create_user(
            email=f"{label}@example.test", password=PASSWORD, is_active=True, is_email_verified=True
        )
        profile, _, _ = ensure_defaults(user)
        profile.full_name = f"Synthetic {label}"
        profile.is_signup_completed = True
        profile.save(update_fields=["full_name", "is_signup_completed"])
    return user, profile


def company_for(owner, name, acn):
    with use_migrate():
        company = Company.objects.create(owner=owner, name=name, acn=acn)
    proposal, _ = submit_authority_request(
        requester=owner,
        company_id=company.pk,
        idempotency_key=uuid4(),
        requested_capabilities=[CompanyCapability.ADMIN],
        delegatable_capabilities=list(CompanyCapability.values),
    )
    appointment = admit_authority_request(
        requester=owner,
        request_id=proposal.pk,
        declaration_version=SIGNUP_DECLARATION_VERSION,
        accept_declaration=True,
    ).appointment
    return company, appointment


def retained_evidence(owner, appointment, kind):
    return retain_register_evidence(
        actor=owner,
        company_id=appointment.company_id,
        appointment=appointment.pk,
        kind=kind,
        idempotency_key=uuid4(),
        name=f"{kind}.pdf",
        raw=pdf_bytes(),
        mime_type="application/pdf",
    )[0]


def import_payload(owner, appointment, token, member_id=None):
    register_copy = retained_evidence(owner, appointment, RegisterEvidenceKind.SHARE_REGISTER)
    asic = retained_evidence(owner, appointment, RegisterEvidenceKind.ASIC_EXTRACT)
    return {
        "operation_id": str(uuid4()),
        "appointment": str(appointment.pk),
        "token_id": str(token.pk),
        "register_evidence": str(register_copy.pk),
        "asic_evidence": str(asic.pk),
        "as_at": timezone.now().date().isoformat(),
        "asic_issued_total": "100",
        "asic_member_count": 1,
        "members": [
            {
                "member": str(member_id or uuid4()),
                "name": "Synthetic Member",
                "residential_address": "1 Example Street, Sydney NSW 2000",
                "shares": "100",
                "entered_on": "2020-01-01",
                "allotments": [
                    {
                        "allotted_on": "2020-01-01",
                        "shares": "100",
                        "share_reference": "1-100",
                        "certificate_reference": "SYNTHETIC-001",
                        "amount_paid": "100.00",
                        "amount_unpaid": "0.00",
                        "fully_paid": True,
                        "beneficially_held": True,
                    }
                ],
            }
        ],
        "former_members": [],
        "source_reference": "SYNTHETIC-CORE-IMPORT",
        "source_confirmed": True,
        "reason": "Import the company-provided register",
    }


def populated_register(owner, company, appointment, symbol="CORE"):
    with use_operator():
        token = ShareToken.objects.create(company=company, name="Synthetic ordinary shares", symbol=symbol)
    payload = import_payload(owner, appointment, token)
    proposal = prepare_import(actor=owner, **payload)[0]
    for kind in ("approve", "apply"):
        preview = preview_import_decision(actor=owner, import_id=proposal.pk, appointment=appointment.pk, kind=kind)[1]
        decide_import(
            actor=owner,
            import_id=proposal.pk,
            appointment=appointment.pk,
            kind=kind,
            idempotency_key=uuid4(),
            preview_digest=preview["preview_digest"],
            confirmation=True,
        )
    with use_operator():
        member = RegisterMember.objects.get(pk=payload["members"][0]["member"])
    return token, member


class CoreFixtures:
    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.enterContext(override_settings(PRIVATE_MEDIA_ROOT=directory.name, STORAGES=STORAGES))
        self.scanner = self.enterContext(patch("shared.uploads.scan_upload"))
        self.enterContext(patch("shared.upload_limits.reserve_request"))
        self.enterContext(patch("shared.upload_limits.reserve_bytes"))
        self.owner, self.profile = person("core-owner")
        self.foreign, self.foreign_profile = person("core-foreign")
        self.company, self.appointment = company_for(self.owner, "Synthetic Core Pty Ltd", "111222333")
        self.foreign_company, self.foreign_appointment = company_for(
            self.foreign, "Synthetic Foreign Pty Ltd", "444555666"
        )
        self.token, self.member = populated_register(self.owner, self.company, self.appointment)
        self.client.force_authenticate(self.owner)

    def issue_team(self, capabilities):
        _, code, _ = issue_team_invitation(
            requester=self.owner,
            company_id=self.company.pk,
            inviter_appointment_id=self.appointment.pk,
            idempotency_key=uuid4(),
            capabilities=capabilities,
        )
        return code

    def appoint(self, user, capabilities):
        return accept_team_invitation(
            requester=user,
            code=self.issue_team(capabilities),
            declaration_version=DECLARATION_VERSION,
            accept_declaration=True,
        )

    def appoint_admin(self, label="core-admin"):
        user, _ = person(label)
        return self.appoint(user, [CompanyCapability.ADMIN])

    def invitation_payload(self, **changes):
        return {
            "operation_id": str(uuid4()),
            "company": str(self.company.pk),
            "appointment": str(self.appointment.pk),
            "member": str(self.member.pk),
            "intended_email": self.foreign.email,
            **changes,
        }

    def invite(self, payload):
        with override_settings(DASHBOARD_BASE_URL="https://dashboard.example.test"), patch(
            "tokens.services.member_access.sendgrid_client.send_email", return_value={"success": True}
        ) as delivery:
            response = self.client.post("/api/v1/tokens/member-invitations/send-email/", payload, format="json")
        code = None
        if delivery.called:
            code = delivery.call_args.kwargs["text_content"].split("/member-invitation#", 1)[1].split()[0]
        return response, code

    def decision(self, endpoint, identifier, kind, appointment=None, reason="", **changes):
        appointment = appointment or self.appointment
        fields = {"appointment": str(appointment.pk), "kind": kind, **({"reason": reason} if reason else {})}
        preview = self.client.post(f"{endpoint}{identifier}/decision-preview/", fields, format="json")
        self.assertEqual(preview.status_code, 200, preview.content)
        payload = {
            **fields,
            "idempotency_key": str(uuid4()),
            "preview_digest": preview.json()["previewDigest"],
            "confirmation": True,
            **changes,
        }
        response = self.client.post(f"{endpoint}{identifier}/decide/", payload, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        return response, payload

    def grant_payload(self, **changes):
        authority = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.AUTHORITY)
        terms = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "token_id": str(self.token.pk),
            "member": str(uuid4()),
            "new_member": True,
            "name": "Synthetic Employee",
            "residential_address": "2 Example Street, Sydney NSW 2000",
            "shares": "25",
            "company_event_on": timezone.now().date().isoformat(),
            "terms_on": timezone.now().date().isoformat(),
            "approving_director": "Synthetic Independent Director",
            "terms": "Outright non-paid employee grant",
            "authority_reference": "SYNTHETIC-CORE-GRANT",
            "reason": "Record the company's employee grant",
            "authority_evidence": str(authority.pk),
            "terms_evidence": str(terms.pk),
            "acceptance_required": False,
            **changes,
        }

    def prepare_grant(self, **changes):
        response = self.client.post("/api/v1/tokens/register-grants/", self.grant_payload(**changes), format="json")
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()["uuid"]

    def award_payload(self, **changes):
        agreement = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "token_id": str(self.token.pk),
            "member": str(uuid4()),
            "new_member": True,
            "name": "Synthetic Employee",
            "residential_address": "2 Example Street, Sydney NSW 2000",
            "shares": "30",
            "terms_on": timezone.now().date().isoformat(),
            "terms": "Company-promised non-paid employee award",
            "schedule": "The company separately confirms each vesting event",
            "agreement_evidence": str(agreement.pk),
            **changes,
        }

    def vesting_payload(self, award, **changes):
        evidence = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "award": award,
            "shares": "25",
            "vested_on": timezone.now().date().isoformat(),
            "evidence": str(evidence.pk),
            **changes,
        }

    def linked_grant_payload(self, award, **changes):
        return self.grant_payload(
            **{
                "award": award["operation_id"],
                "member": award["member"],
                "new_member": False,
                "name": award["name"],
                "residential_address": award["residential_address"],
                "terms_on": award["terms_on"],
                "terms": award["terms"],
                "terms_evidence": award["agreement_evidence"],
                **changes,
            }
        )

    def allotment_payload(self, **changes):
        authority = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.AUTHORITY)
        agreement = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        receipt = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "token_id": str(self.token.pk),
            "member": str(uuid4()),
            "new_member": True,
            "name": "Synthetic Investor",
            "residential_address": "3 Example Street, Sydney NSW 2000",
            "shares": "25",
            "company_event_on": timezone.now().date().isoformat(),
            "consideration": "250.00",
            "currency": "AUD",
            "agreement_reference": "SYNTHETIC-EXTERNAL-AGREEMENT",
            "agreement_on": timezone.now().date().isoformat(),
            "terms": "Externally arranged fully paid allotment",
            "agreement_evidence": str(agreement.pk),
            "received_amount": "250.00",
            "received_on": timezone.now().date().isoformat(),
            "receipt_evidence": str(receipt.pk),
            "approving_director": "Synthetic Independent Director",
            "authority_reference": "SYNTHETIC-EXTERNAL-ALLOTMENT",
            "reason": "Record the exact company-approved external investment",
            "authority_evidence": str(authority.pk),
            **changes,
        }

    def transfer_payload(self, evidence, instrument_evidence=None, **changes):
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "token_id": str(self.token.pk),
            "from_member": str(self.member.pk),
            "to_member": str(self.member.pk),
            "new_member": False,
            "shares": "25",
            "company_event_on": timezone.now().date().isoformat(),
            "signed_on": timezone.now().date().isoformat(),
            "lodged_on": timezone.now().date().isoformat(),
            "terms": "Synthetic signed instrument",
            "approving_director": "Synthetic Independent Director",
            "authority_reference": "SYNTHETIC-CORE-TRANSFER",
            "reason": "Record the company-approved transfer",
            "authority_evidence": str(evidence["authority_evidence"]),
            "instrument_evidence": str(instrument_evidence or evidence["terms_evidence"]),
            **changes,
        }

    def award_end_payload(self, award, evidence, **changes):
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "award": award,
            "unvested_shares": "1",
            "vested_shares": "0",
            "company_event_on": timezone.now().date().isoformat(),
            "reason": "Company ends unissued entitlement",
            "evidence": str(getattr(evidence, "pk", evidence)),
            **changes,
        }

    def vesting_reversal_payload(self, vesting, evidence, **changes):
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "vesting": vesting,
            "reversed_shares": "1",
            "company_event_on": timezone.now().date().isoformat(),
            "reason": "Correct vesting",
            "evidence": str(getattr(evidence, "pk", evidence)),
            **changes,
        }

    def particulars_change_payload(self, member, **changes):
        return {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "member": str(member),
            "name": "Synthetic Member",
            "residential_address": "1 Example Street, Sydney NSW 2000",
            "expected": {"name": "Synthetic Member", "residential_address": "1 Example Street, Sydney NSW 2000"},
            **changes,
        }
