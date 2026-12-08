import uuid


def opening_evidence_path(instance, filename):
    return f"companies/{instance.company_id}/register-openings/{instance.pk}/{uuid.uuid4()}.bin"


def link_evidence_path(instance, filename):
    return f"companies/{instance.company_id}/register-links/{instance.pk}/{uuid.uuid4()}.bin"
