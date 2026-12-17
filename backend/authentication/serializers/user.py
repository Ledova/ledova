from django.contrib.auth import get_user_model
from django.core.validators import RegexValidator
from rest_framework import serializers

from authentication.serializers.fields import NormalizedEmailField

User = get_user_model()
PASSWORD_PRESENT = RegexValidator(r"\S", message="Password may not be blank.")


def _identity(instance):
    return {
        "uuid": str(instance.userprofile.uuid) if hasattr(instance, "userprofile") else None,
        "email": instance.email,
        "is_email_verified": instance.is_email_verified,
    }


def _password_field():
    return serializers.CharField(
        max_length=255,
        write_only=True,
        trim_whitespace=False,
        validators=[PASSWORD_PRESENT],
        style={"input_type": "password"},
    )


class EmailVerificationSerializer(serializers.Serializer):
    token = serializers.CharField(required=True)
    email = NormalizedEmailField(required=True)
    password = _password_field()

    def to_representation(self, instance):
        return _identity(instance)


class UserSignupSerializer(serializers.Serializer):
    email = NormalizedEmailField(required=True)
    password = _password_field()
    password_confirm = _password_field()

    def to_representation(self, instance):
        return _identity(instance)


class UserSigninSerializer(serializers.Serializer):
    email = NormalizedEmailField(required=True)
    password = _password_field()

    def to_representation(self, instance):
        return _identity(instance)


class ResendVerificationSerializer(serializers.Serializer):
    email = NormalizedEmailField(required=False)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = NormalizedEmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=64, write_only=True)
    token = serializers.CharField(max_length=100, write_only=True)
    new_password = _password_field()


class SignupRestartSerializer(serializers.Serializer):
    email = NormalizedEmailField(required=True)
    current_password = _password_field()

    def to_representation(self, instance):
        return _identity(instance)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = _password_field()
    new_password = _password_field()
    new_password_confirm = _password_field()

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError({"new_password_confirm": "New passwords do not match."})

        if attrs["current_password"] == attrs["new_password"]:
            raise serializers.ValidationError({"new_password": "New password must be different from current password."})

        return attrs
