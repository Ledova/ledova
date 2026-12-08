import django_filters

from tokens.models import ShareToken


class ShareTokenFilter(django_filters.FilterSet):
    token_type = django_filters.CharFilter()
    company_uuid = django_filters.UUIDFilter(field_name="company__uuid")
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = ShareToken
        fields = []

    def filter_search(self, queryset, name, value):
        return queryset.search(value)
