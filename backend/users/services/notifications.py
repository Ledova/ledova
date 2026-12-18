import logging
from typing import Any, Dict, Optional

from django.conf import settings

from integrations.expo_push import ExpoPushClient, ExpoPushError
from shared.db import atomic
from users.models import DeviceToken, Notification

logger = logging.getLogger(__name__)


def _result(status, **extra):
    return {"status": status, "sent": 0, "failed": 0, **extra}


class NotificationService:
    def __init__(self):
        self.expo_client = ExpoPushClient()

    def notify_user(
        self,
        user,
        title: str,
        body: str,
        data: Optional[Dict[str, Any]] = None,
        notification_type: str = "general",
    ) -> Dict[str, Any]:

        with atomic():
            if not user.__class__.objects.select_for_update(no_key=True).filter(pk=user.pk, is_active=True).exists():
                return _result("skipped", reason="Account inactive")

            Notification.objects.create(
                user=user,
                title=title,
                body=body,
                notification_type=notification_type,
                data=data or {},
            )

            if not settings.EXPO_PUSH_ENABLED:
                return _result("push_disabled")

            device_tokens = list(DeviceToken.objects.filter(user=user, is_active=True))

        if not device_tokens:
            logger.info(f"No active devices for user {user.pk}")
            return _result("no_devices")

        messages = [
            {"to": token.push_token, "title": title, "body": body, "data": data or {}, "sound": "default"}
            for token in device_tokens
        ]

        try:
            results = self.expo_client.send_batch(messages)

            sent = sum(1 for r in results if r.get("status") == "ok")
            failed = len(results) - sent

            for i, result in enumerate(results):
                if result.get("status") == "error":
                    details = result.get("details", {})
                    error_type = details.get("error")

                    if error_type in ["DeviceNotRegistered", "InvalidCredentials"]:
                        token = device_tokens[i]
                        DeviceToken.objects.filter(pk=token.pk).update(is_active=False)
                        logger.info(f"Deactivated device token {token.pk} of user {user.pk}: {error_type}")

            logger.info(f"Sent to user {user.pk}: {sent} successful, {failed} failed")

            return _result("sent", sent=sent, failed=failed, results=results)

        except ExpoPushError as e:
            logger.error(f"Failed to send to user {user.pk}: {e}")
            return _result("error", error=str(e), failed=len(messages))
