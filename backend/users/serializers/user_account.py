from rest_framework import serializers

from authentication.services.signup_access import COMPANY_NOT_INVITED
from users.models import UserAccount
from users.models.user_account import AccountRole
from users.services.company_role import may_represent_company

ROLE_IS_SET = "Role cannot be changed after sign-up is complete."
BOTH_IS_SET_BY_STAFF = "Only staff can give an account both roles."
ACCOUNT_SUMMARY_FIELDS = ("uuid", "account_number", "account_type", "activation_date", "role")


class UserAccountSerializer(serializers.ModelSerializer):
    uuid = serializers.CharField(read_only=True)
    can_register_company = serializers.SerializerMethodField()

    class Meta:
        model = UserAccount
        fields = (*ACCOUNT_SUMMARY_FIELDS, "can_register_company")
        read_only_fields = (
            "uuid",
            "account_number",
            "activation_date",
        )

    def get_can_register_company(self, account) -> bool:
        return may_represent_company(account)

    def validate_role(self, value):
        if value == self.instance.role:
            return value
        if self.instance.user_profile.is_signup_completed:
            raise serializers.ValidationError(ROLE_IS_SET)
        if value == AccountRole.BOTH:
            raise serializers.ValidationError(BOTH_IS_SET_BY_STAFF)
        if value == AccountRole.COMPANY and not may_represent_company(self.instance):
            raise serializers.ValidationError(COMPANY_NOT_INVITED)
        return value
