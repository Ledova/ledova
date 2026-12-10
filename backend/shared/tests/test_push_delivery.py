from unittest.mock import patch

from django.conf import settings
from django.test import TransactionTestCase, override_settings

from shared.db import use_operator
from shared.tests.core_fixtures import person
from users.models import DeviceToken, Notification
from users.tasks.notifications import send_push_notification


class PushDeliveryTest(TransactionTestCase):
    databases = {"default", "app", "operator"}

    def test_disabled_push_keeps_inbox_and_devices_without_later_delivery(self):
        self.assertIs(settings.EXPO_PUSH_ENABLED, False)
        user, _ = person("push-delivery")
        with use_operator():
            device = DeviceToken.objects.create(
                user=user, push_token="ExponentPushToken[synthetic-delivery]", device_type="ios"
            )
        data = {"type": "holding", "event": "issued", "record": "synthetic-record"}
        with patch("users.services.notifications.ExpoPushClient.send_batch", return_value=[{"status": "ok"}]) as send:
            disabled = send_push_notification(
                str(user.pk), "Shares issued", "Synthetic company · Synthetic shares", data
            )
            self.assertEqual(disabled, {"status": "push_disabled", "sent": 0, "failed": 0})
            send.assert_not_called()
            with use_operator():
                notice = Notification.objects.get(user=user)
                self.assertEqual(
                    (notice.title, notice.body, notice.data, notice.is_read),
                    ("Shares issued", "Synthetic company · Synthetic shares", data, False),
                )
                device.refresh_from_db()
                self.assertTrue(device.is_active)
                self.assertEqual(device.push_token, "ExponentPushToken[synthetic-delivery]")

            with override_settings(EXPO_PUSH_ENABLED=True):
                enabled = send_push_notification(str(user.pk), "New notice", "Synthetic later event", {"event": "new"})
            self.assertEqual(enabled, {"status": "sent", "sent": 1, "failed": 0, "results": [{"status": "ok"}]})
            send.assert_called_once_with(
                [
                    {
                        "to": device.push_token,
                        "title": "New notice",
                        "body": "Synthetic later event",
                        "data": {"event": "new"},
                        "sound": "default",
                    }
                ]
            )
            with use_operator():
                self.assertEqual(Notification.objects.filter(user=user).count(), 2)
                self.assertTrue(Notification.objects.filter(pk=notice.pk, is_read=False).exists())
