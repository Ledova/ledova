from collections.abc import Mapping

from rest_framework import serializers


class StrictObjectSerializer(serializers.Serializer):
    object_error = "Submit an object."

    def strict_data(self, data):
        if not isinstance(data, Mapping):
            raise serializers.ValidationError({"non_field_errors": [self.object_error]})
        unexpected = set(data) - set(self.fields)
        if unexpected:
            raise serializers.ValidationError({key: "This field cannot be submitted." for key in sorted(unexpected)})
        return data

    def to_internal_value(self, data):
        return super().to_internal_value(self.strict_data(data))
