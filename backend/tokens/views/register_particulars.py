from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
)

from tokens.models import RegisterParticularsChange
from tokens.serializers.register_particulars import (
    RegisterParticularsChangeCreateSerializer,
    RegisterParticularsChangeSerializer,
)
from tokens.services.register_particulars import edit_particulars
from tokens.views.register_proposal import RegisterProposalViewSet


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("company", OpenApiTypes.UUID),
            OpenApiParameter("member", OpenApiTypes.UUID),
            OpenApiParameter("status", str, enum=["submitted", "applied", "rejected"]),
        ]
    )
)
class RegisterParticularsChangeViewSet(RegisterProposalViewSet):
    queryset = RegisterParticularsChange.objects.none()
    serializer_class = RegisterParticularsChangeSerializer
    scoped_model = RegisterParticularsChange
    filters = {"company": "company_id", "member": "member_id", "status": "status"}
    approved_function = "tokens_register_particulars_approved"
    http_method_names = RegisterProposalViewSet.deletable_methods
    operator_actions = RegisterProposalViewSet.operator_actions | {"destroy", "create"}
    operator_actions_because = (
        "Retained particulars change reads require a current appointment holding "
        "administration or a register capability. The queryset binds every change and file to those companies. "
        "An edit runs the bounded company register command, which checks the caller's current appointment under the "
        "company lock, and its response reads the operator-only decisions. "
        "A delete of one still awaiting a decision runs the bounded delete command under current preparation authority."
    )

    @extend_schema(
        request=RegisterParticularsChangeCreateSerializer,
        responses={201: RegisterParticularsChangeSerializer, 200: RegisterParticularsChangeSerializer},
    )
    def create(self, request):
        return self._create(request, RegisterParticularsChangeCreateSerializer, edit_particulars)
