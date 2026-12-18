from rest_framework import serializers

from users.models.notification import Notification

NOTIFICATION_FIELDS = ("title", "body", "notification_type", "data")


class UnreadCountResponseSerializer(serializers.Serializer):
    unread_count = serializers.IntegerField()


class MarkAllReadResponseSerializer(serializers.Serializer):
    marked = serializers.IntegerField()


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = (
            "uuid",
            *NOTIFICATION_FIELDS,
            "is_read",
            "read_at",
            "is_archived",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "uuid",
            *NOTIFICATION_FIELDS,
            "read_at",
            "created_at",
            "updated_at",
        )
