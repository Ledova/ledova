from rest_framework import mixins, viewsets
from rest_framework.permissions import IsAuthenticated

from shared.views.principal import SetsThePrincipalOnTheConnection
from shared.views.scope import PolicyQuerysets


class AuthenticatedGenericViewSet(PolicyQuerysets, SetsThePrincipalOnTheConnection, viewsets.GenericViewSet):
    abstract = True
    permission_classes = [IsAuthenticated]


class AuthenticatedModelViewSet(PolicyQuerysets, SetsThePrincipalOnTheConnection, viewsets.ModelViewSet):
    abstract = True
    permission_classes = [IsAuthenticated]
    lookup_field = "uuid"


class AuthenticatedListViewSet(
    PolicyQuerysets, SetsThePrincipalOnTheConnection, mixins.ListModelMixin, viewsets.GenericViewSet
):
    abstract = True
    permission_classes = [IsAuthenticated]
    lookup_field = "uuid"


class AuthenticatedReadOnlyViewSet(mixins.RetrieveModelMixin, AuthenticatedListViewSet):
    abstract = True
