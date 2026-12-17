from rest_framework.response import Response


def created_response(request, serializer_class, service, response_serializer):
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    record, created = service(actor=request.user, **serializer.validated_data)
    return Response(response_serializer(record).data, status=201 if created else 200)
