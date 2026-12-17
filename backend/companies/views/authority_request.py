from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from companies.models import CompanyAuthorityRequest
from companies.serializers.authority_request import (
    CompanyAuthorityRequestAdmissionSerializer,
    CompanyAuthorityRequestSerializer,
    CompanyAuthorityRequestUploadSerializer,
    CompanyAuthorityRequestWithdrawalSerializer,
)
from companies.services.authority import (
    admit_authority_request,
    revoke_authority_request,
)
from companies.services.authority_requests import (
    submit_authority_request,
    withdraw_authority_request,
)
from shared.views import AuthenticatedGenericViewSet, stream_stored_file
from shared.views.uploads import UploadProtectedView


class CompanyAuthorityRequestViewSet(
    UploadProtectedView, mixins.ListModelMixin, mixins.RetrieveModelMixin, AuthenticatedGenericViewSet
):
    protect_json_requests = False
    queryset = CompanyAuthorityRequest.objects.none()
    serializer_class = CompanyAuthorityRequestSerializer
    scoped_model = CompanyAuthorityRequest
    lookup_field = "uuid"
    http_method_names = ["get", "post", "head", "options"]
    filterset_fields = ["company"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not request.user.is_active or not request.user.is_email_verified:
            raise PermissionDenied(
                "An active account with verified email is required to access company authority requests."
            )

    def narrow(self, queryset):
        return queryset.filter(requester=self.request.user).select_related("withdrawal", "appointment__revocation")

    serializer_classes = {
        "create": CompanyAuthorityRequestUploadSerializer,
        "withdraw": CompanyAuthorityRequestWithdrawalSerializer,
        "admit": CompanyAuthorityRequestAdmissionSerializer,
        "revoke": CompanyAuthorityRequestWithdrawalSerializer,
    }

    def get_serializer_class(self):
        return self.serializer_classes.get(self.action, self.serializer_class)

    def _response(self, proposal, status_code=status.HTTP_200_OK):
        response = CompanyAuthorityRequestSerializer(proposal, context=self.get_serializer_context())
        return Response(response.data, status=status_code)

    def _change(self, request, action):
        proposal = self.get_object()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._response(action(requester=request.user, request_id=proposal.pk, **serializer.validated_data))

    @extend_schema(responses={201: CompanyAuthorityRequestSerializer, 200: CompanyAuthorityRequestSerializer})
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        proposal, created = submit_authority_request(
            requester=request.user,
            company_id=data["company"],
            **{key: value for key, value in data.items() if key != "company"}
        )
        return self._response(proposal, status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"])
    def file(self, request, uuid=None, format=None):
        proposal = self.get_object()
        return stream_stored_file(proposal.file, proposal.mime_type, proposal.original_filename)

    @extend_schema(
        request=CompanyAuthorityRequestWithdrawalSerializer, responses={200: CompanyAuthorityRequestSerializer}
    )
    @action(detail=True, methods=["post"])
    def withdraw(self, request, uuid=None, format=None):
        return self._change(request, withdraw_authority_request)

    @extend_schema(
        request=CompanyAuthorityRequestAdmissionSerializer, responses={200: CompanyAuthorityRequestSerializer}
    )
    @action(detail=True, methods=["post"])
    def admit(self, request, uuid=None, format=None):
        return self._change(request, admit_authority_request)

    @extend_schema(
        request=CompanyAuthorityRequestWithdrawalSerializer, responses={200: CompanyAuthorityRequestSerializer}
    )
    @action(detail=True, methods=["post"])
    def revoke(self, request, uuid=None, format=None):
        return self._change(request, revoke_authority_request)
