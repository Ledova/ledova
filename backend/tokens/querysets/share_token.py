from django.db import models
from django.db.models import (
    Case,
    Exists,
    F,
    Func,
    OuterRef,
    QuerySet,
    TextField,
    Value,
    When,
)


class ShareTokenQuerySet(QuerySet):

    def issued_by(self, user):
        if user is None or not user.is_authenticated:
            return self.none()
        return self.filter(company__owner=user)

    def _company_scope(self, method, user):
        from companies.models import Company

        return self.filter(company__in=getattr(Company.objects, method)(user))

    def register_readable_by(self, user):
        return self._company_scope("register_readable_by", user)

    def register_preparable_by(self, user):
        return self._company_scope("register_preparable_by", user)

    def with_company(self):
        return self.select_related("company")

    def with_class_deletion_access(self, user):
        from companies.models import Company

        preparable = Company.objects.register_preparable_by(user).filter(pk=OuterRef("company_id"))
        return self.annotate(class_preparable=Exists(preparable)).annotate(
            deletion_blocked_reason=Case(
                When(
                    class_preparable=True,
                    then=Func(F("pk"), function="tokens_class_deletion_reason", output_field=TextField()),
                ),
                default=Value(None),
                output_field=TextField(),
            )
        )

    def search(self, query):
        if not query:
            return self
        return self.filter(models.Q(name__icontains=query) | models.Q(symbol__icontains=query))
