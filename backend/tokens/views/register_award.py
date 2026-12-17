from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
)
from rest_framework.decorators import action
from rest_framework.response import Response

from shared.api.validation import validated
from shared.views import AuthenticatedReadOnlyViewSet, stream_rechecked_file
from tokens.models import (
    RegisterAward,
    RegisterAwardEnd,
    RegisterAwardVesting,
    RegisterAwardVestingReversal,
)
from tokens.serializers.register_award import (
    RegisterAwardCreateSerializer,
    RegisterAwardEndCreateSerializer,
    RegisterAwardEndSerializer,
    RegisterAwardSerializer,
    RegisterAwardVestingCreateSerializer,
    RegisterAwardVestingReversalCreateSerializer,
    RegisterAwardVestingReversalSerializer,
    RegisterAwardVestingSerializer,
)
from tokens.services.register_awards import (
    record_award,
    record_award_end,
    record_award_vesting,
    record_award_vesting_reversal,
)


def _create(view, request, serializer_class, create):
    serializer = validated(serializer_class(data=request.data))
    record, created = create(actor=request.user, **serializer.validated_data)
    current = view.get_queryset().get(pk=record.pk)
    return Response(view.get_serializer_class()(current).data, status=201 if created else 200)


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("company", OpenApiTypes.UUID),
            OpenApiParameter("token", OpenApiTypes.UUID),
            OpenApiParameter("member", OpenApiTypes.UUID),
        ]
    )
)
class RegisterAwardViewSet(AuthenticatedReadOnlyViewSet):
    queryset = RegisterAward.objects.none()
    serializer_class = RegisterAwardSerializer
    scoped_model = RegisterAward
    operator_actions = frozenset({"list", "retrieve", "create", "file"})
    operator_actions_because = (
        "Private promised employee agreements are read only through current exact-company register appointments. "
        "The bounded durable producer checks current personal preparation authority and retains immutable evidence."
    )
    http_method_names = ["get", "post", "head", "options"]

    def narrow(self, queryset):
        return queryset.readable_by(self.request.user).select_related("preparing_appointment__appointee_profile")

    def filter_queryset(self, queryset):
        queryset = super().filter_queryset(queryset)
        for name, field in {"company": "company_id", "token": "token_id", "member": "member"}.items():
            value = self.request.query_params.get(name)
            if value:
                queryset = queryset.filter(**{field: value})
        return queryset

    @extend_schema(
        request=RegisterAwardCreateSerializer, responses={201: RegisterAwardSerializer, 200: RegisterAwardSerializer}
    )
    def create(self, request):
        return _create(self, request, RegisterAwardCreateSerializer, record_award)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"])
    def file(self, request, uuid=None, format=None):
        award = self.get_object()
        return stream_rechecked_file(self, award.file, award.agreement_snapshot["mime_type"])


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("company", OpenApiTypes.UUID),
            OpenApiParameter("award", OpenApiTypes.UUID),
        ]
    )
)
class RegisterAwardVestingViewSet(AuthenticatedReadOnlyViewSet):
    queryset = RegisterAwardVesting.objects.none()
    serializer_class = RegisterAwardVestingSerializer
    scoped_model = RegisterAwardVesting
    operator_actions = frozenset({"list", "retrieve", "create", "file"})
    operator_actions_because = (
        "Private company-confirmed vesting facts and files require current exact-company register appointments. "
        "The durable preparation producer serializes against the award and retains attributable evidence."
    )
    http_method_names = ["get", "post", "head", "options"]

    def narrow(self, queryset):
        return queryset.readable_by(self.request.user).select_related("preparing_appointment__appointee_profile")

    def filter_queryset(self, queryset):
        queryset = super().filter_queryset(queryset)
        for name, field in {"company": "company_id", "award": "award_id"}.items():
            value = self.request.query_params.get(name)
            if value:
                queryset = queryset.filter(**{field: value})
        return queryset

    @extend_schema(
        request=RegisterAwardVestingCreateSerializer,
        responses={201: RegisterAwardVestingSerializer, 200: RegisterAwardVestingSerializer},
    )
    def create(self, request):
        return _create(self, request, RegisterAwardVestingCreateSerializer, record_award_vesting)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"])
    def file(self, request, uuid=None, format=None):
        vesting = self.get_object()
        return stream_rechecked_file(self, vesting.file, vesting.evidence_snapshot["mime_type"])


@extend_schema_view(
    list=extend_schema(
        parameters=[OpenApiParameter("company", OpenApiTypes.UUID), OpenApiParameter("award", OpenApiTypes.UUID)]
    )
)
class RegisterAwardEndViewSet(RegisterAwardVestingViewSet):
    queryset = RegisterAwardEnd.objects.none()
    serializer_class = RegisterAwardEndSerializer
    scoped_model = RegisterAwardEnd
    operator_actions_because = (
        "Append-only entitlement facts and private evidence require current exact-company register appointments. "
        "The bounded preparation producer locks the award and rechecks quantities, dates and commit-time authority."
    )

    @extend_schema(
        request=RegisterAwardEndCreateSerializer,
        responses={201: RegisterAwardEndSerializer, 200: RegisterAwardEndSerializer},
    )
    def create(self, request):
        return _create(self, request, RegisterAwardEndCreateSerializer, record_award_end)


@extend_schema_view(
    list=extend_schema(
        parameters=[OpenApiParameter("company", OpenApiTypes.UUID), OpenApiParameter("award", OpenApiTypes.UUID)]
    )
)
class RegisterAwardVestingReversalViewSet(RegisterAwardVestingViewSet):
    queryset = RegisterAwardVestingReversal.objects.none()
    serializer_class = RegisterAwardVestingReversalSerializer
    scoped_model = RegisterAwardVestingReversal
    operator_actions_because = (
        "Append-only entitlement facts and private evidence require current exact-company register appointments. "
        "The bounded preparation producer locks the award and rechecks quantities, dates and commit-time authority."
    )

    @extend_schema(
        request=RegisterAwardVestingReversalCreateSerializer,
        responses={201: RegisterAwardVestingReversalSerializer, 200: RegisterAwardVestingReversalSerializer},
    )
    def create(self, request):
        return _create(self, request, RegisterAwardVestingReversalCreateSerializer, record_award_vesting_reversal)
