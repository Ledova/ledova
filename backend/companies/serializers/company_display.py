from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from companies.constants import COMPANY_ADDRESS_FIELDS
from companies.models import Company
from companies.serializers.capabilities import CapabilityListField
from companies.services.administration import (
    company_administrative_access,
    company_contact,
)


class _CompanyUserProfileSerializer(serializers.Serializer):

    full_name = serializers.CharField(read_only=True, allow_null=True)


class CompanyAdministrativeAccessSerializer(serializers.Serializer):
    capabilities = CapabilityListField(read_only=True)
    draft_setup = serializers.BooleanField(read_only=True)


class _CompanyAdministrativeSerializer(serializers.ModelSerializer):
    is_owner = serializers.SerializerMethodField()
    administrative_access = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    company_type_display = serializers.CharField(
        source="get_company_type_display",
        read_only=True,
    )

    def get_is_owner(self, obj) -> bool:
        actor = getattr(self.context.get("request"), "user", None)
        return bool(actor and actor.is_authenticated and obj.owner_id == actor.pk)

    @extend_schema_field(CompanyAdministrativeAccessSerializer)
    def get_administrative_access(self, obj):
        return company_administrative_access(obj, getattr(self.context.get("request"), "user", None))


class CompanyListSerializer(_CompanyAdministrativeSerializer):

    class Meta:
        model = Company
        fields = [
            "uuid",
            "name",
            "trading_name",
            "display_name",
            "acn",
            "company_type",
            "company_type_display",
            "status",
            "status_display",
            "industry",
            "city",
            "state",
            "created_at",
            "is_owner",
            "administrative_access",
        ]
        read_only_fields = fields


class CompanyDetailSerializer(_CompanyAdministrativeSerializer):
    email = serializers.SerializerMethodField()
    primary_contact = serializers.SerializerMethodField()

    @extend_schema_field(serializers.EmailField(allow_null=True))
    def get_email(self, obj):
        actor = getattr(self.context.get("request"), "user", None)
        if actor is None:
            return obj.email
        contact = company_contact(obj, actor)
        return contact["email"] if contact else None

    @extend_schema_field(_CompanyUserProfileSerializer(allow_null=True))
    def get_primary_contact(self, obj):
        actor = getattr(self.context.get("request"), "user", None)
        if actor is None:
            return _CompanyUserProfileSerializer(obj.primary_contact).data if obj.primary_contact else None
        contact = company_contact(obj, actor)
        profile = contact["primary_contact"] if contact else None
        return _CompanyUserProfileSerializer(profile).data if profile is not None else None

    class Meta:
        model = Company
        fields = [
            "uuid",
            "name",
            "trading_name",
            "display_name",
            "company_type",
            "company_type_display",
            "acn",
            "abn",
            "status",
            "status_display",
            "email",
            "phone",
            *COMPANY_ADDRESS_FIELDS,
            "activated_at",
            "description",
            "industry",
            "founded_year",
            "share_ownership_with_members",
            "ownership_sharing_changed_by",
            "ownership_sharing_changed_at",
            "primary_contact",
            "created_at",
            "updated_at",
            "is_owner",
            "administrative_access",
        ]
        read_only_fields = [
            "uuid",
            "status",
            "email",
            "activated_at",
            "created_at",
            "updated_at",
            "share_ownership_with_members",
            "ownership_sharing_changed_by",
            "ownership_sharing_changed_at",
        ]
