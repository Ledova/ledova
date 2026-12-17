from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
)
from rest_framework.decorators import action
from rest_framework.response import Response

from shared.views import stream_stored_file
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
from tokens.views.register_proposal import RegisterProposalViewSet


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("company", OpenApiTypes.UUID),
            OpenApiParameter("token", OpenApiTypes.UUID),
            OpenApiParameter("member", OpenApiTypes.UUID),
            OpenApiParameter("status", str, enum=["submitted", "applied", "rejected"]),
        ]
    )
)
class RegisterAllotmentViewSet(RegisterProposalViewSet):
    queryset = RegisterAllotment.objects.none()
    serializer_class = RegisterAllotmentSerializer
    scoped_model = RegisterAllotment
    filters = {"company": "company_id", "token": "token_id", "member": "member", "status": "status"}
    approved_function = ALLOTMENTS.approved_function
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

    @extend_schema(
        request=RegisterAllotmentCreateSerializer,
        responses={201: RegisterAllotmentSerializer, 200: RegisterAllotmentSerializer},
    )
    def create(self, request):
        return self._create(request, RegisterAllotmentCreateSerializer, prepare_allotment)

    def _private_file(self, allotment, source):
        response = stream_stored_file(source.file, source.evidence_snapshot["mime_type"])
        try:
            self.get_object()
        except BaseException:
            response.close()
            raise
        return response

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

    @extend_schema(
        request=RegisterAllotmentDecisionRequestSerializer, responses=RegisterAllotmentDecisionPreviewSerializer
    )
    @action(detail=True, methods=["post"], url_path="decision-preview")
    def decision_preview(self, request, uuid=None, format=None):
        serializer = RegisterAllotmentDecisionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _, result = preview_allotment_decision(actor=request.user, allotment_id=uuid, **serializer.validated_data)
        return Response(RegisterAllotmentDecisionPreviewSerializer(result).data)

    @extend_schema(request=RegisterAllotmentDecideSerializer, responses=RegisterAllotmentSerializer)
    @action(detail=True, methods=["post"])
    def decide(self, request, uuid=None, format=None):
        serializer = RegisterAllotmentDecideSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._respond(decide_allotment(actor=request.user, allotment_id=uuid, **serializer.validated_data))
