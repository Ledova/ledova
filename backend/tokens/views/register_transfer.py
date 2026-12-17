from drf_spectacular.utils import OpenApiTypes, extend_schema, extend_schema_view
from rest_framework.decorators import action

from shared.views import stream_stored_file
from tokens.models import RegisterTransfer
from tokens.serializers.register_transfer import (
    RegisterTransferCreateSerializer,
    RegisterTransferDecideSerializer,
    RegisterTransferDecisionPreviewSerializer,
    RegisterTransferDecisionRequestSerializer,
    RegisterTransferSerializer,
)
from tokens.services.register_transfers import (
    TRANSFERS,
    decide_transfer,
    prepare_transfer,
    preview_transfer_decision,
)
from tokens.views.register_proposal import (
    RegisterDecisionProposalViewSet,
    RegisterProposalViewSet,
    proposal_list_schema,
)


@extend_schema_view(
    decision_preview=extend_schema(
        request=RegisterTransferDecisionRequestSerializer, responses=RegisterTransferDecisionPreviewSerializer
    ),
    decide=extend_schema(request=RegisterTransferDecideSerializer, responses=RegisterTransferSerializer),
)
@proposal_list_schema("company", "token", "from_member", "to_member")
class RegisterTransferViewSet(RegisterDecisionProposalViewSet):
    queryset = RegisterTransfer.objects.none()
    serializer_class = RegisterTransferSerializer
    scoped_model = RegisterTransfer
    filters = {
        "company": "company_id",
        "token": "token_id",
        "from_member": "from_member",
        "to_member": "to_member",
        "status": "status",
    }
    approved_function = TRANSFERS.approved_function
    decision_request_serializer = RegisterTransferDecisionRequestSerializer
    decision_preview_serializer = RegisterTransferDecisionPreviewSerializer
    decision_decide_serializer = RegisterTransferDecideSerializer
    preview_decision = staticmethod(preview_transfer_decision)
    decide_proposal = staticmethod(decide_transfer)
    decision_id_field = "transfer_id"
    related = ("register_entry",)
    http_method_names = RegisterProposalViewSet.deletable_methods
    operator_actions = RegisterProposalViewSet.operator_actions | {
        "destroy",
        "create",
        "instrument_file",
        "decision_preview",
        "decide",
    }
    operator_actions_because = (
        "Retained direct transfers and private files are read only through the exact-company register queryset. "
        "Bounded preparation and decisions check current company appointments under the company lock; "
        "the operator connection performs the exact approved ledger effect and reads append-only decisions. "
        "A delete of one still awaiting a decision runs the bounded delete command under current preparation authority."
    )

    @RegisterProposalViewSet.create_schema(RegisterTransferCreateSerializer, RegisterTransferSerializer)
    def create(self, request):
        return self._create(request, RegisterTransferCreateSerializer, prepare_transfer)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="instrument-file")
    def instrument_file(self, request, uuid=None, format=None):
        proposal = self.get_object()
        return stream_stored_file(proposal.instrument_file, proposal.instrument_snapshot["mime_type"])
