from rest_framework import serializers

from tokens.models import (
    RegisterAgreement,
    RegisterAllotment,
    RegisterAllotmentDecision,
    RegisterContribution,
)
from tokens.serializers.register_decision import (
    DECIDED_HEAD_FIELDS,
    DECIDED_TAIL_FIELDS,
    RegisterDecidedSerializer,
    RegisterDecideSerializer,
    RegisterIssueDecisionPreviewSerializer,
    RegisterIssueDecisionRequestSerializer,
    RegisterIssueDecisionSerializer,
    RegisterMemberProposalCreateSerializer,
)


class RegisterAllotmentCreateSerializer(RegisterMemberProposalCreateSerializer):
    company_event_on = serializers.DateField()
    consideration = serializers.RegexField(regex=r"^(?:0|[1-9][0-9]{0,17})(?:[.][0-9]{1,2})?$")
    currency = serializers.ChoiceField(choices=["AUD"])
    agreement_reference = serializers.CharField(max_length=255)
    agreement_on = serializers.DateField()
    terms = serializers.CharField(max_length=1000)
    agreement_evidence = serializers.UUIDField()
    received_amount = serializers.RegexField(regex=r"^(?:0|[1-9][0-9]{0,17})(?:[.][0-9]{1,2})?$")
    received_on = serializers.DateField()
    receipt_evidence = serializers.UUIDField()
    approving_director = serializers.CharField(max_length=255)
    authority_reference = serializers.CharField(max_length=255)
    reason = serializers.CharField(max_length=1000)
    authority_evidence = serializers.UUIDField()


class RegisterAgreementSerializer(serializers.ModelSerializer):
    recorded_at = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = RegisterAgreement
        fields = [
            "uuid",
            "reference",
            "agreed_on",
            "terms",
            "evidence",
            "evidence_fingerprint",
            "evidence_snapshot",
            "recorded_by",
            "recorded_at",
        ]
        read_only_fields = fields


class RegisterContributionSerializer(serializers.ModelSerializer):
    recorded_at = serializers.DateTimeField(source="created_at", read_only=True)
    company_recorded = serializers.SerializerMethodField()

    class Meta:
        model = RegisterContribution
        fields = [
            "uuid",
            "amount",
            "currency",
            "received_on",
            "evidence",
            "evidence_fingerprint",
            "evidence_snapshot",
            "recorded_by",
            "recorded_at",
            "company_recorded",
        ]
        read_only_fields = fields

    def get_company_recorded(self, obj) -> bool:
        return True


class RegisterAllotmentDecisionRequestSerializer(RegisterIssueDecisionRequestSerializer):
    pass


class RegisterAllotmentDecideSerializer(RegisterAllotmentDecisionRequestSerializer, RegisterDecideSerializer):
    pass


class RegisterAllotmentHolderSerializer(serializers.Serializer):
    member = serializers.UUIDField()
    name = serializers.CharField(allow_null=True)
    shares = serializers.CharField()


class RegisterAllotmentDecisionPreviewSerializer(RegisterIssueDecisionPreviewSerializer):
    complete_issue = serializers.BooleanField(default=False)
    class_name = serializers.CharField()
    class_code = serializers.CharField()
    current_holders = RegisterAllotmentHolderSerializer(many=True)
    member = serializers.UUIDField()
    consideration = serializers.CharField()
    currency = serializers.CharField()
    agreement = RegisterAgreementSerializer()
    contribution = RegisterContributionSerializer()
    authority_reference = serializers.CharField()
    reason = serializers.CharField()
    current_shares = serializers.CharField()
    after_shares = serializers.CharField()


class RegisterAllotmentDecisionSerializer(RegisterIssueDecisionSerializer):
    class Meta(RegisterIssueDecisionSerializer.Meta):
        model = RegisterAllotmentDecision


class RegisterAllotmentSerializer(RegisterDecidedSerializer):
    effective_on = serializers.SerializerMethodField()
    agreement = RegisterAgreementSerializer(read_only=True)
    contribution = RegisterContributionSerializer(read_only=True)
    decisions = RegisterAllotmentDecisionSerializer(many=True, read_only=True)

    class Meta:
        model = RegisterAllotment
        fields = [
            "uuid",
            "company",
            "token",
            "member",
            "new_member",
            "name",
            "residential_address",
            "shares",
            "consideration",
            "currency",
            "effective_on",
            "company_event_on",
            "agreement",
            "contribution",
            "approving_director",
            "authority_reference",
            "reason",
            "authority_evidence",
            "evidence_fingerprint",
            "evidence_snapshot",
            *DECIDED_HEAD_FIELDS,
            "register_entry",
            *DECIDED_TAIL_FIELDS,
        ]
        read_only_fields = fields
