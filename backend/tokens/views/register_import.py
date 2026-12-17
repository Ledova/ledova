from drf_spectacular.utils import OpenApiTypes, extend_schema, extend_schema_view
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound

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
from tokens.views.register_proposal import (
    RegisterDecisionProposalViewSet,
    RegisterProposalViewSet,
    proposal_list_schema,
)


@extend_schema_view(
    decision_preview=extend_schema(
        request=RegisterImportDecisionRequestSerializer, responses=RegisterImportDecisionPreviewSerializer
    ),
    decide=extend_schema(request=RegisterImportDecideSerializer, responses=RegisterImportSerializer),
)
@proposal_list_schema("company", "token")
class RegisterImportViewSet(RegisterDecisionProposalViewSet):
    queryset = RegisterImport.objects.none()
    serializer_class = RegisterImportSerializer
    scoped_model = RegisterImport
    filters = {"company": "company_id", "token": "token_id", "status": "status"}
    approved_function = IMPORTS.approved_function
    decision_request_serializer = RegisterImportDecisionRequestSerializer
    decision_preview_serializer = RegisterImportDecisionPreviewSerializer
    decision_decide_serializer = RegisterImportDecideSerializer
    preview_decision = staticmethod(preview_import_decision)
    decide_proposal = staticmethod(decide_import)
    decision_id_field = "import_id"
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

    @RegisterProposalViewSet.create_schema(RegisterImportCreateSerializer, RegisterImportSerializer)
    def create(self, request):
        return self._create(request, RegisterImportCreateSerializer, prepare_import)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="asic-file")
    def asic_file(self, request, uuid=None, format=None):
        proposal = self.get_object()
        if not proposal.asic_file:
            raise NotFound("This import keeps no ASIC extract copy.")
        return stream_stored_file(proposal.asic_file, proposal.asic_snapshot["mime_type"])
