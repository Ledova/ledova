from rest_framework import serializers


class DeleteAccountRequestSerializer(serializers.Serializer):
    current_password = serializers.CharField(max_length=255, write_only=True, trim_whitespace=False)


class DeletedAccountResponseSerializer(serializers.Serializer):
    message = serializers.CharField()


class ExportedUserSerializer(serializers.Serializer):
    email = serializers.EmailField()
    date_joined = serializers.DateTimeField()
    is_email_verified = serializers.BooleanField()


class ExportedProfileSerializer(serializers.Serializer):
    full_name = serializers.CharField(allow_null=True, allow_blank=True)
    residential_address = serializers.CharField(allow_null=True, allow_blank=True)
    created_at = serializers.DateTimeField()


class ExportedFinancialProfileSerializer(serializers.Serializer):
    occupation = serializers.CharField(allow_null=True, allow_blank=True)
    source_of_funds = serializers.JSONField(allow_null=True)
    source_of_funds_other_text = serializers.CharField(allow_null=True, allow_blank=True)
    intended_use = serializers.CharField(allow_null=True, allow_blank=True)
    intended_use_other_text = serializers.CharField(allow_null=True, allow_blank=True)


class ExportedAccountSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    account_number = serializers.CharField()
    account_type = serializers.CharField()
    activation_date = serializers.DateTimeField(allow_null=True)
    created_at = serializers.DateTimeField()


class ExportedTermsAcceptanceSerializer(serializers.Serializer):
    version = serializers.CharField()
    statement = serializers.CharField()
    created_at = serializers.DateTimeField()


class AccountExportDataSerializer(serializers.Serializer):
    exported_at = serializers.DateTimeField()
    user = ExportedUserSerializer()
    profile = ExportedProfileSerializer(allow_null=True)
    financial_profile = ExportedFinancialProfileSerializer(allow_null=True)
    account = ExportedAccountSerializer(allow_null=True)
    terms_acceptances = ExportedTermsAcceptanceSerializer(many=True)
