from django.shortcuts import get_object_or_404

from authentication.services.sessions import require_live_session
from shared.db import atomic, use_operator
from users.models import DeviceToken


def register_device_token(user, push_token, device_type, *, session_jti):
    with use_operator(), atomic():
        get_object_or_404(user.__class__.objects.select_for_update(no_key=True), pk=user.pk, is_active=True)
        require_live_session(session_jti)
        return DeviceToken.objects.update_or_create(
            push_token=push_token,
            defaults={"user": user, "device_type": device_type, "is_active": True},
        )


def unregister_device_token(push_token):
    deleted, _ = DeviceToken.objects.filter(push_token=push_token).delete()
    return deleted
