from rest_framework import serializers

from companies.models import CompanyCapability


class CapabilityListField(serializers.ListField):
    def __init__(self, **kwargs):
        super().__init__(child=serializers.ChoiceField(choices=CompanyCapability.choices), **kwargs)
