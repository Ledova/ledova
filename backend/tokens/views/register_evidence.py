from drf_spectacular.utils import extend_schema
from rest_framework.parsers import FormParser, MultiPartParser

from shared.views import AuthenticatedGenericViewSet
from shared.views.uploads import UploadProtectedView
from tokens.models import RegisterEvidence
from tokens.serializers.register_import import (
    RegisterEvidenceSerializer,
    RegisterEvidenceUploadSerializer,
)
from tokens.services.register_evidence import upload_register_evidence
from tokens.views.creation import created_response


class RegisterEvidenceViewSet(UploadProtectedView, AuthenticatedGenericViewSet):
    queryset = RegisterEvidence.objects.none()
    serializer_class = RegisterEvidenceSerializer
    scoped_model = RegisterEvidence
    parser_classes = [MultiPartParser, FormParser]
    http_method_names = ["post", "options"]

    def narrow(self, queryset):
        return queryset.none()

    @extend_schema(
        request={"multipart/form-data": RegisterEvidenceUploadSerializer},
        responses={201: RegisterEvidenceSerializer, 200: RegisterEvidenceSerializer},
    )
    def create(self, request):
        return created_response(
            request, RegisterEvidenceUploadSerializer, upload_register_evidence, RegisterEvidenceSerializer
        )
