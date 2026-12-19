from django.db.models import BooleanField, DateTimeField, F, Func
from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
)
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from shared.api.validation import validated
from shared.views import AuthenticatedReadOnlyViewSet, stream_stored_file
from tokens.services.pending_deletion import delete_proposal


def proposal_list_schema(*fields):
    parameters = [OpenApiParameter(field, OpenApiTypes.UUID) for field in fields]
    parameters.append(OpenApiParameter("status", str, enum=["submitted", "applied", "rejected"]))
    return extend_schema_view(list=extend_schema(parameters=parameters))


def decision_schema(view):
    return extend_schema_view(
        decision_preview=extend_schema(
            request=view.decision_request_serializer, responses=view.decision_preview_serializer
        ),
        decide=extend_schema(request=view.decision_decide_serializer, responses=view.serializer_class),
    )(view)


def with_decisions(queryset, approved_function):
    queryset = queryset.select_related("preparing_appointment__appointee_profile")
    if not approved_function:
        return queryset
    return queryset.prefetch_related("decisions__appointment__appointee_profile").annotate(
        approval_current=Func(
            F("uuid"),
            Func(function="clock_timestamp", output_field=DateTimeField()),
            function=approved_function,
            output_field=BooleanField(),
        )
    )


class RegisterProposalViewSet(AuthenticatedReadOnlyViewSet):
    abstract = True
    operator_actions = frozenset({"list", "retrieve", "file"})
    ordering = ["-created_at", "-uuid"]
    http_method_names = ["get", "post", "head", "options"]
    filters = {}
    approved_function = ""
    related = ()

    def narrow(self, queryset):
        return queryset.register_readable_by(self.request.user)

    def filter_queryset(self, queryset):
        queryset = self.filter_by_query(super().filter_queryset(queryset), self.filters)
        queryset = with_decisions(queryset, self.approved_function)
        if self.related:
            queryset = queryset.select_related(*self.related)
        return queryset

    def _respond(self, proposal, status=200):
        current = with_decisions(self.get_queryset(), self.approved_function)
        if self.related:
            current = current.select_related(*self.related)
        return Response(self.get_serializer_class()(current.get(pk=proposal.pk)).data, status=status)

    def _create(self, request, serializer_class, prepare):
        serializer = validated(serializer_class(data=request.data))
        proposal, created = prepare(actor=request.user, **serializer.validated_data)
        return self._respond(proposal, status=201 if created else 200)

    def destroy(self, request, uuid=None):
        delete_proposal(actor=request.user, proposal=self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"])
    def file(self, request, uuid=None, format=None):
        proposal = self.get_object()
        if not proposal.file:
            raise NotFound("This record keeps no uploaded document copy.")
        return stream_stored_file(proposal.file, proposal.evidence_snapshot["mime_type"])


class RegisterDecisionProposalViewSet(RegisterProposalViewSet):
    abstract = True
    deletable_methods = ["get", "post", "delete", "head", "options"]
    http_method_names = deletable_methods
    operator_actions = RegisterProposalViewSet.operator_actions | {
        "destroy",
        "create",
        "decision_preview",
        "decide",
    }
    decision_request_serializer = None
    decision_preview_serializer = None
    decision_decide_serializer = None
    preview_decision = None
    decide_proposal = None
    decision_id_field = ""

    def _decision(self, request, uuid, serializer_class, service):
        serializer = validated(serializer_class(data=request.data))
        return service(actor=request.user, **{self.decision_id_field: uuid}, **serializer.validated_data)

    @action(detail=True, methods=["post"], url_path="decision-preview")
    def decision_preview(self, request, uuid=None, format=None):
        _, result = self._decision(request, uuid, self.decision_request_serializer, self.preview_decision)
        return Response(self.decision_preview_serializer(result).data)

    @action(detail=True, methods=["post"])
    def decide(self, request, uuid=None, format=None):
        return self._respond(self._decision(request, uuid, self.decision_decide_serializer, self.decide_proposal))
