from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from authentication.serializers.fields import NormalizedEmailField
from companies.serializers.strict import StrictObjectSerializer
from tokens.models import (
    MemberAssociation,
    MemberInvitation,
)
from tokens.services.member_access import _query


class MemberInvitationCreateSerializer(StrictObjectSerializer):
    operation_id = serializers.UUIDField()
    company = serializers.UUIDField()
    appointment = serializers.UUIDField()
    member = serializers.UUIDField()
    intended_email = NormalizedEmailField()
    acceptance_deadline = serializers.DateTimeField(required=False, allow_null=True, default=None)


class MemberInvitationAcceptSerializer(StrictObjectSerializer):
    code = serializers.RegexField(r"^[A-Za-z0-9_-]{43}$", trim_whitespace=False, write_only=True)
    user_account = serializers.UUIDField()
    confirmation = serializers.BooleanField()


class MemberInvitationPreviewRequestSerializer(StrictObjectSerializer):
    code = serializers.RegexField(r"^[A-Za-z0-9_-]{43}$", trim_whitespace=False, write_only=True)


class MemberInvitationSubjectSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    name = serializers.CharField()


class MemberInvitationPreviewSerializer(serializers.Serializer):
    company = MemberInvitationSubjectSerializer()
    member = MemberInvitationSubjectSerializer()
    intended_email = serializers.EmailField()
    acceptance_deadline = serializers.DateTimeField()
    status = serializers.ChoiceField(choices=["pending", "accepted"])


class MemberInvitationSerializer(serializers.ModelSerializer):
    status = serializers.SerializerMethodField()

    class Meta:
        model = MemberInvitation
        fields = [
            "uuid",
            "company",
            "member",
            "intended_email",
            "issued_by",
            "appointment",
            "acceptance_deadline",
            "status",
            "created_at",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.ChoiceField(choices=["pending", "expired", "unavailable", "accepted", "revoked"]))
    def get_status(self, obj):
        from django.utils import timezone

        association = getattr(obj, "association", None)
        if association:
            return "accepted" if association.current else "revoked"
        if obj.acceptance_deadline <= timezone.now():
            return "expired"
        return "pending" if _query("tokens_member_invitation_current", obj.pk) else "unavailable"


class MemberInvitationIssuedSerializer(MemberInvitationSerializer):
    code = serializers.CharField(read_only=True, allow_null=True)

    class Meta(MemberInvitationSerializer.Meta):
        fields = [*MemberInvitationSerializer.Meta.fields, "code"]
        read_only_fields = fields


class MemberInvitationEmailSerializer(MemberInvitationSerializer):
    email_delivery = serializers.ChoiceField(choices=["accepted"], read_only=True)

    class Meta(MemberInvitationSerializer.Meta):
        fields = [*MemberInvitationSerializer.Meta.fields, "email_delivery"]
        read_only_fields = fields


class MemberAssociationSerializer(serializers.ModelSerializer):
    class Meta:
        model = MemberAssociation
        fields = [
            "uuid",
            "invitation",
            "company",
            "member",
            "user",
            "user_account",
            "accepted_email",
            "current",
            "created_at",
        ]
        read_only_fields = fields


class MemberAssociationRevokeSerializer(StrictObjectSerializer):
    appointment = serializers.UUIDField()
    idempotency_key = serializers.UUIDField()
    reason = serializers.CharField(max_length=1000)
