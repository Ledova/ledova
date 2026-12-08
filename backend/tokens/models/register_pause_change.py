import uuid


def pause_evidence_path(instance, filename):
    return f"companies/{instance.company_id}/register-pause-changes/{instance.pk}/{uuid.uuid4()}.bin"
