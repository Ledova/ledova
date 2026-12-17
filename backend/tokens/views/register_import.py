from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
)
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from shared.views import stream_stored_file
from tokens.models import RegisterImport
from tokens.serializers.register_import import (
    RegisterImportCreateSerializer,
    RegisterImportDecideSerializer,
    RegisterImportDecisionPreviewSerializer,
    RegisterImportDecisionRequestSerializer,
    RegisterImportSerializer,
)
from tokens.services.register_imports import (
    IMPORTS,
    decide_import,
    prepare_import,
    preview_import_decision,
)
from tokens.views.register_proposal import RegisterProposalViewSet


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("company", OpenApiTypes.UUID),
            OpenApiParameter("token", OpenApiTypes.UUID),
            OpenApiParameter("status", str, enum=["submitted", "applied", "rejected"]),
        ]
    )
)
class RegisterImportViewSet(RegisterProposalViewSet):
    queryset = RegisterImport.objects.none()
    serializer_class = RegisterImportSerializer
    scoped_model = RegisterImport
    filters = {"company": "company_id", "token": "token_id", "status": "status"}
    approved_function = IMPORTS.approved_function
    http_method_names = RegisterProposalViewSet.deletable_methods
    operator_actions = RegisterProposalViewSet.operator_actions | {
        "destroy",
        "create",
        "asic_file",
        "decision_preview",
        "decide",
    }
    operator_actions_because = (
        "Retained import reads require a current appointment holding "
        "administration or a register capability. The queryset binds every proposal and file to those companies. "
        "Preparation, previews and decisions run the bounded company register command, which checks the caller's "
        "current appointment under the company lock, and their responses read the operator-only decisions. "
        "A delete of one still awaiting a decision runs the bounded delete command under current preparation authority."
    )

    @extend_schema(
        request=RegisterImportCreateSerializer,
        responses={201: RegisterImportSerializer, 200: RegisterImportSerializer},
    )
    def create(self, request):
        return self._create(request, RegisterImportCreateSerializer, prepare_import)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="asic-file")
    def asic_file(self, request, uuid=None, format=None):
        proposal = self.get_object()
        if not proposal.asic_file:
            raise NotFound("This import keeps no ASIC extract copy.")
        return stream_stored_file(proposal.asic_file, proposal.asic_snapshot["mime_type"])

    @extend_schema(request=RegisterImportDecisionRequestSerializer, responses=RegisterImportDecisionPreviewSerializer)
    @action(detail=True, methods=["post"], url_path="decision-preview")
    def decision_preview(self, request, uuid=None, format=None):
        serializer = RegisterImportDecisionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _, preview = preview_import_decision(actor=request.user, import_id=uuid, **serializer.validated_data)
        return Response(RegisterImportDecisionPreviewSerializer(preview).data)

    @extend_schema(request=RegisterImportDecideSerializer, responses=RegisterImportSerializer)
    @action(detail=True, methods=["post"])
    def decide(self, request, uuid=None, format=None):
        serializer = RegisterImportDecideSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._respond(decide_import(actor=request.user, import_id=uuid, **serializer.validated_data))
