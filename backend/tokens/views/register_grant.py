from drf_spectacular.utils import OpenApiTypes, extend_schema, extend_schema_view
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound

from shared.views import stream_rechecked_file, stream_stored_file
from tokens.models import RegisterGrant
from tokens.serializers.register_grant import (
    RegisterGrantCreateSerializer,
    RegisterGrantDecideSerializer,
    RegisterGrantDecisionPreviewSerializer,
    RegisterGrantDecisionRequestSerializer,
    RegisterGrantSerializer,
)
from tokens.services.register_grants import (
    GRANTS,
    decide_grant,
    prepare_grant,
    preview_grant_decision,
)
from tokens.views.register_proposal import (
    RegisterDecisionProposalViewSet,
    RegisterProposalViewSet,
    proposal_list_schema,
)


@extend_schema_view(
    decision_preview=extend_schema(
        request=RegisterGrantDecisionRequestSerializer, responses=RegisterGrantDecisionPreviewSerializer
    ),
    decide=extend_schema(request=RegisterGrantDecideSerializer, responses=RegisterGrantSerializer),
)
@proposal_list_schema("company", "token", "member")
class RegisterGrantViewSet(RegisterDecisionProposalViewSet):
    queryset = RegisterGrant.objects.none()
    serializer_class = RegisterGrantSerializer
    scoped_model = RegisterGrant
    filters = {"company": "company_id", "token": "token_id", "member": "member", "status": "status"}
    approved_function = GRANTS.approved_function
    decision_request_serializer = RegisterGrantDecisionRequestSerializer
    decision_preview_serializer = RegisterGrantDecisionPreviewSerializer
    decision_decide_serializer = RegisterGrantDecideSerializer
    preview_decision = staticmethod(preview_grant_decision)
    decide_proposal = staticmethod(decide_grant)
    decision_id_field = "grant_id"
    related = ("register_entry",)
    http_method_names = RegisterProposalViewSet.deletable_methods
    operator_actions = RegisterProposalViewSet.operator_actions | {
        "destroy",
        "create",
        "terms_file",
        "acceptance_file",
        "decision_preview",
        "decide",
    }
    operator_actions_because = (
        "Retained non-paid grants and private files are read only through this request's exact-company register "
        "queryset. Bounded preparation and decisions check current company appointments under the company lock; "
        "the operator connection performs the exact approved ledger effect and reads append-only decisions. "
        "A delete of one still awaiting a decision runs the bounded delete command under current preparation authority."
    )

    @RegisterProposalViewSet.create_schema(RegisterGrantCreateSerializer, RegisterGrantSerializer)
    def create(self, request):
        return self._create(request, RegisterGrantCreateSerializer, prepare_grant)

    def _private_file(self, grant, stored, mime_type):
        if grant.award_id is not None:
            return stream_rechecked_file(self, stored, mime_type)
        return stream_stored_file(stored, mime_type)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"])
    def file(self, request, uuid=None, format=None):
        grant = self.get_object()
        return self._private_file(grant, grant.file, grant.evidence_snapshot["mime_type"])

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="terms-file")
    def terms_file(self, request, uuid=None, format=None):
        grant = self.get_object()
        return self._private_file(grant, grant.terms_file, grant.terms_snapshot["mime_type"])

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="acceptance-file")
    def acceptance_file(self, request, uuid=None, format=None):
        grant = self.get_object()
        if not grant.acceptance_required:
            raise NotFound("This grant's terms require no acceptance document.")
        return self._private_file(grant, grant.acceptance_file, grant.acceptance_snapshot["mime_type"])
