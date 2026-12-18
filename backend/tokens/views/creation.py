from drf_spectacular.utils import extend_schema
from rest_framework.response import Response

from shared.api.validation import validated


def created_schema(request, response):
    return extend_schema(request=request, responses={201: response, 200: response})


def created_response(request, serializer_class, service, response_serializer=None, *, view=None):
    serializer = validated(serializer_class(data=request.data))
    record, created = service(actor=request.user, **serializer.validated_data)
    if view is not None:
        record = view.get_queryset().get(pk=record.pk)
        response_serializer = view.get_serializer_class()
    return Response(response_serializer(record).data, status=201 if created else 200)
