from django.db.models import QuerySet
from django.utils import timezone


class RegisterMemberDocumentQuerySet(QuerySet):
    def readable_by(self, user):
        from companies.models import REGISTER_READERS, CompanyAppointment

        companies = CompanyAppointment.objects.current_company_ids(user, REGISTER_READERS, at=timezone.now())
        return self.filter(company_id__in=companies).select_related("evidence")
