from rest_framework import serializers

from companies.constants import COMPANY_IDENTITY_FIELDS
from companies.models import Company, CompanyStatus
from companies.services.company import register_company
from companies.services.editing import update_company
from companies.validators import (
    an_acn_no_registered_company_holds,
    checked_abn,
    checked_acn,
    with_matching_identifiers,
)


class _CompanyUserProfileCreateSerializer(serializers.Serializer):

    first_name = serializers.CharField(max_length=100, required=True)
    last_name = serializers.CharField(max_length=100, required=True)


class CompanyIdentifierSerializer(serializers.ModelSerializer):
    def validate_abn(self, value):
        return checked_abn(value)

    def validate(self, data):
        return with_matching_identifiers(self, data)


class CompanyRegistrationSerializer(CompanyIdentifierSerializer):

    primary_contact = _CompanyUserProfileCreateSerializer(write_only=True, required=True)

    class Meta:
        model = Company
        extra_kwargs = {"acn": {"validators": []}}
        fields = [
            *COMPANY_IDENTITY_FIELDS,
            "primary_contact",
        ]

    def validate_acn(self, value):
        return checked_acn(value)

    def create(self, validated_data):
        contact_data = validated_data.pop("primary_contact")
        user = self.context["request"].user

        return register_company(owner=user, primary_contact_data=contact_data, **validated_data)


class CompanyUpdateSerializer(CompanyIdentifierSerializer):

    class Meta:
        model = Company
        extra_kwargs = {"acn": {"validators": []}}
        fields = [
            *COMPANY_IDENTITY_FIELDS,
            "address_line_1",
            "address_line_2",
            "city",
            "state",
            "postcode",
            "phone",
            "description",
            "industry",
            "share_ownership_with_members",
        ]

    def validate_acn(self, value):
        if self.instance.status == CompanyStatus.DRAFT:
            return checked_acn(value)
        return an_acn_no_registered_company_holds(value, other_than=self.instance)

    def update(self, instance, validated_data):
        return update_company(instance, validated_data, actor=self.context["request"].user)
