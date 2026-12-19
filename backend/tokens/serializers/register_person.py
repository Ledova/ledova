from rest_framework import serializers

from tokens.constants import REGISTER_IMPORT_ADDRESS_LENGTH
from tokens.models import RegisterPersonRegistration

MEMBER_PARTICULARS_FIELDS = ("uuid", "company", "member", "name", "residential_address")


class RegisterPersonCreateSerializer(serializers.Serializer):
    operation_id = serializers.UUIDField()
    company = serializers.UUIDField()
    appointment = serializers.UUIDField()
    member = serializers.UUIDField()
    name = serializers.CharField(max_length=255)
    residential_address = serializers.CharField(max_length=REGISTER_IMPORT_ADDRESS_LENGTH)


class RegisterPersonRegistrationSerializer(serializers.ModelSerializer):
    class Meta:
        model = RegisterPersonRegistration
        fields = [
            *MEMBER_PARTICULARS_FIELDS,
            "preparing_appointment",
            "submitted_by",
            "created_at",
        ]
        read_only_fields = fields


class RegisterMemberSelectionSerializer(serializers.Serializer):
    member = serializers.UUIDField()
    name = serializers.CharField(allow_null=True)
    residential_address = serializers.CharField(allow_null=True)
    current_shares = serializers.CharField()
    entered_on = serializers.DateField(allow_null=True)
    last_ceased_on = serializers.DateField(allow_null=True)
    particulars_retained = serializers.BooleanField()
    on_register = serializers.BooleanField(
        required=False, help_text="Whether the person has ever held shares on a company register."
    )

    has_awards = serializers.BooleanField(required=False)
    follows_profile = serializers.BooleanField(
        required=False,
        help_text="Whether a current Ledova account link keeps the person's particulars up to date from their profile.",
    )
    deletable = serializers.BooleanField(
        required=False,
        help_text="Whether the company can delete this person now: no shares and no register records naming them.",
    )


class RegisterAwardRecipientSerializer(serializers.Serializer):
    member = serializers.UUIDField()
    name = serializers.CharField()
    residential_address = serializers.CharField()


class RegisterMembersSerializer(serializers.Serializer):
    members = RegisterMemberSelectionSerializer(many=True)
    award_recipients = RegisterAwardRecipientSerializer(many=True)


class RegisterPeopleSerializer(serializers.Serializer):
    company = serializers.UUIDField()
    members = RegisterMemberSelectionSerializer(many=True)
