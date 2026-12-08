import uuid


def capital_evidence_path(instance, filename):
    return f"companies/{instance.company_id}/register-capital-increases/{instance.pk}/{uuid.uuid4()}.bin"
