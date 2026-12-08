from drf_spectacular.helpers import forced_singular_serializer
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.response import Response

from shared.views.base import AuthenticatedGenericViewSet
from users.models.user_preferences import UserPreferences
from users.serializers.user_preferences import UserPreferencesSerializer


class UserPreferencesViewSet(mixins.ListModelMixin, AuthenticatedGenericViewSet):
    serializer_class = UserPreferencesSerializer
    ordering = ["-created_at"]
    ordering_fields = ["created_at"]

    scoped_model = UserPreferences

    @extend_schema(responses={200: forced_singular_serializer(UserPreferencesSerializer)})
    def list(self, request):
        preferences = self.get_queryset().first()
        if preferences is None:
            return Response(
                {"detail": "User preferences not found. Create them first."}, status=status.HTTP_404_NOT_FOUND
            )
        return Response(self.get_serializer(preferences).data)
