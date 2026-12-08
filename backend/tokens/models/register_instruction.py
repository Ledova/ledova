import uuid


def instruction_evidence_path(instance, filename):
    return f"companies/{instance.company_id}/register-instructions/{instance.pk}/{uuid.uuid4()}.bin"
