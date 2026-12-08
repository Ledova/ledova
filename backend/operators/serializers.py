from rest_framework import serializers

from operators.models import Operator


class OperatorSerializer(serializers.ModelSerializer):

    class Meta:
        model = Operator
        fields = [
            "name",
            "legal_name",
            "abn",
            "contact_email",
            "website",
        ]
        read_only_fields = fields
