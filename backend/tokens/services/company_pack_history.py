from tokens.constants import FORMER_MEMBER_RETENTION_MONTHS
from tokens.models import RegisterCorrection, RegisterImport, RegisterParticularsChange
from tokens.services.company_pack_documents import asic_evidence_path, evidence_path
from tokens.services.register import former_identity_label, months_after

REVIEWED = "reviewed_by__userprofile"


def _whole(value):
    return None if value is None else str(int(value))


def _name(user):
    if user is None:
        return None
    profile = getattr(user, "userprofile", None)
    return (profile.full_name if profile is not None else "") or ""


def _ordered(records):
    return records.select_related(REVIEWED).order_by("created_at", "uuid")


def _evidence(record):
    snapshot = record.evidence_snapshot or {}
    return {
        "document": getattr(record, "source_document", None),
        "document_type": snapshot.get("document_type"),
        "name": snapshot.get("name"),
        "mime_type": snapshot.get("mime_type"),
        "size": snapshot.get("file_size"),
        "sha256": snapshot.get("sha256"),
        "path": evidence_path(record),
    }


def _provided_by(record):
    return "company" if record.preparing_appointment_id else "staff_verified"


def _decisions(record):
    return [
        {
            "kind": decision.kind,
            "decided_by": _name(decision.decided_by),
            "decided_at": decision.decided_at,
            "reason": decision.reason,
        }
        for decision in record.decisions.select_related("decided_by__userprofile").order_by("decided_at", "uuid")
    ]


def _decided(record, authority, **terms):
    return {
        "uuid": record.pk,
        "submitted_at": record.created_at,
        "authority": authority,
        "approving_director": record.approving_director,
        "authority_reference": record.authority_reference,
        "reason": record.reason,
        **terms,
        "evidence": _evidence(record),
        "status": record.status,
        "reviewer": _name(record.reviewed_by),
        "reviewed_at": record.reviewed_at,
        "rejection_reason": record.rejection_reason,
    }


def authority_records(company, token) -> dict:
    return {
        "imports": list(_ordered(RegisterImport.objects.filter(company=company, token=token))),
        "corrections": list(_ordered(RegisterCorrection.objects.filter(company=company, register__token=token))),
    }


def authority(records) -> dict:
    return {
        "imports": [
            _decided(
                record,
                record.authority,
                as_at=record.as_at,
                source_reference=record.source_reference,
                source_confirmed=record.source_confirmed,
                correction_of=record.correction_of_id,
                base_sequence=record.base_sequence,
                base_hash=record.base_hash,
                members=record.members,
                former_members=record.former_members,
                asic={
                    "document": record.asic_document,
                    "issued_total": _whole(record.asic_issued_total),
                    "member_count": record.asic_member_count,
                    "sha256": record.asic_fingerprint,
                    "size": record.asic_snapshot.get("file_size") if record.asic_snapshot else None,
                    "path": asic_evidence_path(record) if record.asic_file else None,
                },
                provided_by=_provided_by(record),
                decisions=_decisions(record),
                register_sequence=record.register_sequence,
            )
            for record in records["imports"]
        ],
        "corrections": [
            _decided(
                correction,
                correction.authority,
                corrects=correction.corrects_id,
                effective_on=correction.effective_on,
                changes=correction.changes,
                base_sequence=correction.base_sequence,
                base_hash=correction.base_hash,
                provided_by=_provided_by(correction),
                decisions=_decisions(correction),
                entry=correction.applied_entry_id,
            )
            for correction in records["corrections"]
        ],
    }


def particulars_change_records(company) -> list:
    return list(_ordered(RegisterParticularsChange.objects.filter(company=company)))


def particulars_changes(records) -> list:
    return [
        {
            "uuid": change.pk,
            "submitted_at": change.created_at,
            "member": change.member_id,
            "name": change.name,
            "residential_address": change.residential_address,
            "as_at": change.as_at,
            "reason": change.reason,
            "previous_particulars": change.previous_particulars,
            "evidence": _evidence(change),
            "provided_by": "member" if change.member_association_id else _provided_by(change),
            "decisions": _decisions(change),
            "status": change.status,
            "reviewer": None if change.member_association_id else _name(change.reviewed_by),
            "reviewed_at": change.reviewed_at,
            "rejection_reason": change.rejection_reason,
        }
        for change in records
    ]


def former_members(stored) -> list:
    return [
        {
            "name": row.name,
            "residential_address": row.residential_address,
            "shares_at_cessation": _whole(row.shares_at_cessation),
            "ceased_on": row.ceased_on,
            "retain_until": months_after(row.ceased_on, FORMER_MEMBER_RETENTION_MONTHS),
            "identity_source": former_identity_label(row.identity_source),
            "recorded_at": row.created_at,
        }
        for row in ([] if stored is None else stored["former_members"])
    ]


def due(items, token) -> list:
    return [
        {
            "sequence": item["sequence"],
            "kind": item["kind"],
            "effective_on": item["effective_on"],
            "output": item["output"],
            "due_on": item["due_on"],
            "overdue": item["overdue"],
        }
        for item in items
        if item["token"].pk == token.pk
    ]
