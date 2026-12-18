from rest_framework.parsers import FormParser, MultiPartParser

from shared.views import AuthenticatedGenericViewSet
from shared.views.uploads import UploadProtectedView
from tokens.models import RegisterEvidence
from tokens.serializers.register_import import (
    RegisterEvidenceSerializer,
    RegisterEvidenceUploadSerializer,
)
from tokens.services.register_evidence import upload_register_evidence
from tokens.views.creation import created_response, created_schema


class RegisterEvidenceViewSet(UploadProtectedView, AuthenticatedGenericViewSet):
    queryset = RegisterEvidence.objects.none()
    serializer_class = RegisterEvidenceSerializer
    scoped_model = RegisterEvidence
    parser_classes = [MultiPartParser, FormParser]
    http_method_names = ["post", "options"]

    def narrow(self, queryset):
        return queryset.none()

    @created_schema({"multipart/form-data": RegisterEvidenceUploadSerializer}, RegisterEvidenceSerializer)
    def create(self, request):
        return created_response(
            request, RegisterEvidenceUploadSerializer, upload_register_evidence, RegisterEvidenceSerializer
        )
