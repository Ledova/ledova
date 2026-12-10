from rest_framework.exceptions import AuthenticationFailed

from authentication.services.tokens import TokenService
from shared.db import atomic, use_operator
from users.models import DeviceToken
from users.services.accounts import lock_active_user


def register_device_token(user, push_token, device_type, *, session_jti):
    with use_operator(), atomic():
        lock_active_user(user)
        if not TokenService.is_session_live(session_jti):
            raise AuthenticationFailed("Your session has expired. Sign in again.")
        return DeviceToken.objects.update_or_create(
            push_token=push_token,
            defaults={"user": user, "device_type": device_type, "is_active": True},
        )


def unregister_device_token(push_token):
    deleted, _ = DeviceToken.objects.filter(push_token=push_token).delete()
    return deleted
