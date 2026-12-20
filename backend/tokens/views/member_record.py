from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
)
from rest_framework.decorators import action
from rest_framework.response import Response

from tokens.models import MemberAssociation
from tokens.serializers import member_record as schema
from tokens.services import member_access as service
from tokens.views.member_access import MemberAccessViewSet


class MemberRecordViewSet(MemberAccessViewSet):
    scoped_model = MemberAssociation
    queryset = MemberAssociation.objects.none()
    serializer_class = schema.MemberRecordSerializer
    operator_actions = MemberAccessViewSet.operator_actions | {"retrieve"}
    operator_actions_because = (
        "A current explicit member association binds this signed-in user and actual owned account to one company "
        "and member. The operator projects that member's own retained balances, deltas, awards and vesting. "
        "An explicit company choice adds aggregate ownership and the member's own class quantities within "
        "one revalidated snapshot, without counterparties, private authority files or appointment rights."
    )

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "private, no-store"
        return response

    def narrow(self, queryset):
        return service.own_associations(queryset.select_related("company"), self.request.user)

    @extend_schema(responses=schema.MemberRecordSerializer(many=True))
    def list(self, request):
        rows = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(rows)
        items = rows if page is None else page
        data = schema.MemberRecordSerializer(
            [service.own_record(item, actor=request.user) for item in items], many=True
        ).data
        return self.get_paginated_response(data) if page is not None else Response(data)

    @extend_schema(responses=schema.MemberRecordSerializer)
    def retrieve(self, request, uuid=None):
        return Response(schema.MemberRecordSerializer(service.own_record(self.get_object(), actor=request.user)).data)

    @extend_schema(
        parameters=[OpenApiParameter("token", OpenApiTypes.UUID, required=True)],
        responses=schema.MemberRecordEntriesSerializer,
    )
    @action(detail=True, methods=["get"])
    def entries(self, request, uuid=None, format=None):
        from rest_framework import serializers

        token = serializers.UUIDField().run_validation(request.query_params.get("token"))
        return Response(schema.MemberRecordEntriesSerializer(service.own_entries(self.get_object(), token)).data)
