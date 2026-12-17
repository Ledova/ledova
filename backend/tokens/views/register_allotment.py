from drf_spectacular.utils import OpenApiTypes, extend_schema, extend_schema_view
from rest_framework.decorators import action

from shared.views import stream_rechecked_file
from tokens.models import RegisterAllotment
from tokens.serializers.register_allotment import (
    RegisterAllotmentCreateSerializer,
    RegisterAllotmentDecideSerializer,
    RegisterAllotmentDecisionPreviewSerializer,
    RegisterAllotmentDecisionRequestSerializer,
    RegisterAllotmentSerializer,
)
from tokens.services.register_allotments import (
    ALLOTMENTS,
    decide_allotment,
    prepare_allotment,
    preview_allotment_decision,
)
from tokens.views.register_proposal import (
    RegisterDecisionProposalViewSet,
    RegisterProposalViewSet,
    proposal_list_schema,
)


@extend_schema_view(
    decision_preview=extend_schema(
        request=RegisterAllotmentDecisionRequestSerializer, responses=RegisterAllotmentDecisionPreviewSerializer
    ),
    decide=extend_schema(request=RegisterAllotmentDecideSerializer, responses=RegisterAllotmentSerializer),
)
@proposal_list_schema("company", "token", "member")
class RegisterAllotmentViewSet(RegisterDecisionProposalViewSet):
    queryset = RegisterAllotment.objects.none()
    serializer_class = RegisterAllotmentSerializer
    scoped_model = RegisterAllotment
    filters = {"company": "company_id", "token": "token_id", "member": "member", "status": "status"}
    approved_function = ALLOTMENTS.approved_function
    decision_request_serializer = RegisterAllotmentDecisionRequestSerializer
    decision_preview_serializer = RegisterAllotmentDecisionPreviewSerializer
    decision_decide_serializer = RegisterAllotmentDecideSerializer
    preview_decision = staticmethod(preview_allotment_decision)
    decide_proposal = staticmethod(decide_allotment)
    decision_id_field = "allotment_id"
    related = ("agreement", "contribution", "register_entry")
    http_method_names = RegisterProposalViewSet.deletable_methods
    operator_actions = RegisterProposalViewSet.operator_actions | {
        "destroy",
        "create",
        "agreement_file",
        "receipt_file",
        "decision_preview",
        "decide",
    }
    operator_actions_because = (
        "Private external agreements, company receipt attestations and allotted capital are read only through "
        "current personal appointments for this exact company. Preparation and exact decisions lock the company; "
        "the operator records the sole approved ISSUE and retains append-only sources and decisions. "
        "A delete of one still awaiting a decision runs the bounded delete command under current preparation authority."
    )

    @RegisterProposalViewSet.create_schema(RegisterAllotmentCreateSerializer, RegisterAllotmentSerializer)
    def create(self, request):
        return self._create(request, RegisterAllotmentCreateSerializer, prepare_allotment)

    def _private_file(self, allotment, source):
        return stream_rechecked_file(self, source.file, source.evidence_snapshot["mime_type"])

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"])
    def file(self, request, uuid=None, format=None):
        allotment = self.get_object()
        return self._private_file(allotment, allotment)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="agreement-file")
    def agreement_file(self, request, uuid=None, format=None):
        allotment = self.get_object()
        return self._private_file(allotment, allotment.agreement)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="receipt-file")
    def receipt_file(self, request, uuid=None, format=None):
        allotment = self.get_object()
        return self._private_file(allotment, allotment.contribution)
