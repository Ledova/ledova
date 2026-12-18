from rest_framework import serializers

from tokens.constants import REGISTER_IMPORT_ADDRESS_LENGTH
from tokens.models import RegisterPersonRegistration
from tokens.serializers.register_transfer import RegisterMemberSelectionSerializer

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


class RegisterPeopleSerializer(serializers.Serializer):
    company = serializers.UUIDField()
    members = RegisterMemberSelectionSerializer(many=True)
