import uuid

from django.conf import settings
from django.db import models

from shared.models import BaseModel
from tokens.querysets import RegisterProposalQuerySet


class RegisterCorrectionAuthority(models.TextChoices):
    DIRECTOR_RESOLUTION = "director_resolution", "Director resolution"
    COURT_ORDER = "court_order", "Court order"


class RegisterCorrectionStatus(models.TextChoices):
    SUBMITTED = "submitted", "Submitted"
    APPLIED = "applied", "Applied"
    REJECTED = "rejected", "Rejected"


class RegisterProposal(BaseModel):
    objects = RegisterProposalQuerySet.as_manager()
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    status = models.CharField(max_length=16, choices=RegisterCorrectionStatus.choices, default="submitted")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+", null=True, editable=False
    )
    reviewed_at = models.DateTimeField(null=True, editable=False)
    rejection_reason = models.CharField(max_length=1000, blank=True, editable=False)
    preparing_appointment = models.ForeignKey(
        "companies.CompanyAppointment", on_delete=models.PROTECT, related_name="+", null=True
    )
    evidence_fingerprint = models.CharField(max_length=64)
    evidence_snapshot = models.JSONField()

    class Meta:
        abstract = True


class RegisterProposalAuthority(RegisterProposal):
    approving_director = models.CharField(max_length=255)
    authority_reference = models.CharField(max_length=255)
    reason = models.CharField(max_length=1000)

    class Meta:
        abstract = True


def correction_evidence_path(instance, filename):
    return f"companies/{instance.company_id}/register-corrections/{instance.pk}/{uuid.uuid4()}.bin"


class RegisterIssueProposal(RegisterProposalAuthority):
    new_member = models.BooleanField()
    name = models.CharField(max_length=255)
    residential_address = models.TextField()
    shares = models.DecimalField(max_digits=78, decimal_places=0)
    company_event_on = models.DateField(null=True)
    authority_evidence = models.ForeignKey("tokens.RegisterEvidence", on_delete=models.PROTECT, related_name="+")

    class Meta:
        abstract = True
