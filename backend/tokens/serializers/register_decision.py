from datetime import date

from rest_framework import serializers

from tokens.constants import REGISTER_IMPORT_ADDRESS_LENGTH
from tokens.models import RegisterDecisionKind

DECIDED_HEAD_FIELDS = (
    "preparing_appointment",
    "prepared_by_name",
    "provided_by",
    "submitted_by",
    "status",
    "stage",
)
DECIDED_TAIL_FIELDS = (
    "reviewed_by",
    "reviewed_at",
    "rejection_reason",
    "decisions",
    "created_at",
)
EVIDENCE_FIELDS = ("evidence", "evidence_fingerprint", "evidence_snapshot")
AUTHORITY_FIELDS = ("authority_reference", "reason", "authority_evidence", "evidence_fingerprint", "evidence_snapshot")
PROPOSAL_MEMBER_FIELDS = ("member", "new_member", "name", "residential_address", "shares")


def prefixed_evidence_fields(prefix):
    return (f"{prefix}_evidence", f"{prefix}_fingerprint", f"{prefix}_snapshot")


class RegisterOperationSerializer(serializers.Serializer):
    operation_id = serializers.UUIDField()
    appointment = serializers.UUIDField()


class RegisterMemberProposalCreateSerializer(RegisterOperationSerializer):
    token_id = serializers.UUIDField()
    member = serializers.UUIDField()
    new_member = serializers.BooleanField()
    name = serializers.CharField(max_length=255, allow_blank=True, required=False, default="")
    residential_address = serializers.CharField(
        max_length=REGISTER_IMPORT_ADDRESS_LENGTH, allow_blank=True, required=False, default=""
    )
    shares = serializers.RegexField(regex=r"^[1-9][0-9]{0,77}$")


class RegisterIssueDecisionPreviewSerializer(serializers.Serializer):
    apply_appointment = serializers.UUIDField(allow_null=True, default=None)
    preview_digest = serializers.CharField()
    unmet_requirements = serializers.ListField(child=serializers.CharField())
    can_decide = serializers.BooleanField()
    new_member = serializers.BooleanField()
    name = serializers.CharField()
    residential_address = serializers.CharField()
    shares = serializers.CharField()
    company_event_on = serializers.DateField(allow_null=True)
    effective_on = serializers.DateField(allow_null=True)
    approving_director = serializers.CharField()
    register_sequence = serializers.IntegerField()
    issued_supply = serializers.CharField()
    after_issued_supply = serializers.CharField()


class RegisterDecisionRequestSerializer(serializers.Serializer):
    appointment = serializers.UUIDField()
    kind = serializers.ChoiceField(choices=RegisterDecisionKind.choices)
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class RegisterCompletionDecisionRequestSerializer(RegisterDecisionRequestSerializer):
    completion_field = ""

    def validate(self, attrs):
        complete = attrs[self.completion_field]
        if complete and (attrs["kind"] != "approve" or attrs["reason"]):
            raise serializers.ValidationError("Completion requires approval without a rejection reason.")
        if "apply_appointment" in attrs and not complete:
            raise serializers.ValidationError("An application appointment requires completion.")
        return attrs


class RegisterIssueDecisionRequestSerializer(RegisterCompletionDecisionRequestSerializer):
    complete_issue = serializers.BooleanField(required=False, default=False)
    apply_appointment = serializers.UUIDField(required=False)
    completion_field = "complete_issue"


class RegisterDecideSerializer(RegisterDecisionRequestSerializer):
    idempotency_key = serializers.UUIDField()
    preview_digest = serializers.RegexField(regex=r"^[0-9a-f]{64}$")
    confirmation = serializers.BooleanField()


class RegisterDecisionSerializer(serializers.ModelSerializer):
    decided_by_name = serializers.CharField(source="appointment.appointee_profile.full_name", read_only=True)

    class Meta:
        fields = [
            "uuid",
            "kind",
            "decided_by",
            "decided_by_name",
            "appointment",
            "idempotency_key",
            "digest",
            "reason",
            "decided_at",
        ]
        read_only_fields = fields


class RegisterCompletionDecisionSerializer(RegisterDecisionSerializer):
    approval_appointment = serializers.UUIDField(
        source="completion_approval_appointment_id", read_only=True, allow_null=True
    )

    def get_complete(self, obj) -> bool:
        return obj.completion_approval_appointment_id is not None


class RegisterIssueDecisionSerializer(RegisterCompletionDecisionSerializer):
    complete_issue = serializers.SerializerMethodField(method_name="get_complete")

    class Meta(RegisterDecisionSerializer.Meta):
        fields = [*RegisterDecisionSerializer.Meta.fields, "complete_issue", "approval_appointment"]
        read_only_fields = fields


class RegisterDecidedSerializer(serializers.ModelSerializer):
    stage = serializers.SerializerMethodField()
    provided_by = serializers.SerializerMethodField()
    prepared_by_name = serializers.SerializerMethodField()
    effective_on = serializers.SerializerMethodField()

    def get_stage(self, obj) -> str:
        if obj.status != "submitted":
            return obj.status
        return "approved" if obj.approval_current else "submitted"

    def get_provided_by(self, obj) -> str:
        return "company" if obj.preparing_appointment_id else "staff_verified"

    def get_prepared_by_name(self, obj) -> str | None:
        if obj.preparing_appointment is None:
            return None
        return obj.preparing_appointment.appointee_profile.full_name or ""

    def get_effective_on(self, obj) -> date | None:
        return obj.register_entry.effective_on if obj.register_entry_id else None
