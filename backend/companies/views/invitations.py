from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response

from companies.models import CompanyTeamInvitation
from companies.serializers.team import (
    CompanyTeamInvitationAcceptSerializer,
    CompanyTeamInvitationCreateSerializer,
    CompanyTeamInvitationIssuedSerializer,
    CompanyTeamInvitationSerializer,
    OwnCompanyAppointmentSerializer,
)
from companies.services.authority_requests import _require_requester
from companies.services.team import (
    accept_team_invitation,
    delete_team_invitation,
    issue_team_invitation,
)
from shared.api.validation import validated
from shared.views import AuthenticatedGenericViewSet


class CompanyTeamInvitationViewSet(mixins.ListModelMixin, AuthenticatedGenericViewSet):
    queryset = CompanyTeamInvitation.objects.none()
    serializer_class = CompanyTeamInvitationSerializer
    scoped_model = CompanyTeamInvitation
    http_method_names = ["get", "post", "delete", "head", "options"]
    lookup_field = "uuid"
    operator_actions = frozenset({"list", "destroy"})
    operator_actions_because = (
        "The inviter-private list loads acceptance timestamps through appointee-private appointments; "
        "its queryset always binds the authenticated inviter and returns no appointee identity or evidence. "
        "Deleting an open invitation runs the bounded company command, which requires current administration."
    )

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        _require_requester(request.user)

    def narrow(self, queryset):
        return queryset.filter(inviter=self.request.user).select_related("appointment")

    def get_serializer_class(self):
        if self.action == "create":
            return CompanyTeamInvitationCreateSerializer
        if self.action == "accept":
            return CompanyTeamInvitationAcceptSerializer
        return self.serializer_class

    @extend_schema(responses={201: CompanyTeamInvitationIssuedSerializer, 200: CompanyTeamInvitationIssuedSerializer})
    def create(self, request, *args, **kwargs):
        serializer = validated(self.get_serializer(data=request.data))
        data = serializer.validated_data
        invitation, code, created = issue_team_invitation(
            requester=request.user,
            company_id=data["company"],
            inviter_appointment_id=data["inviter_appointment"],
            **{key: value for key, value in data.items() if key not in ("company", "inviter_appointment")}
        )
        response = CompanyTeamInvitationSerializer(invitation, context=self.get_serializer_context()).data
        response = Response(
            {**response, "code": code}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )
        response["Cache-Control"] = "private, no-store"
        return response

    def destroy(self, request, uuid=None):
        delete_team_invitation(requester=request.user, invitation_id=uuid)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(request=CompanyTeamInvitationAcceptSerializer, responses={200: OwnCompanyAppointmentSerializer})
    @action(detail=False, methods=["post"])
    def accept(self, request, format=None):
        serializer = validated(self.get_serializer(data=request.data))
        appointment = accept_team_invitation(requester=request.user, **serializer.validated_data)
        return Response(OwnCompanyAppointmentSerializer(appointment, context=self.get_serializer_context()).data)
