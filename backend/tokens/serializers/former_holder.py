from rest_framework import serializers

from tokens.services.register import former_identity_label


class FormerMemberSerializer(serializers.Serializer):

    uuid = serializers.UUIDField(read_only=True)
    name = serializers.CharField(read_only=True)
    residential_address = serializers.CharField(read_only=True)
    shares_at_cessation = serializers.DecimalField(max_digits=78, decimal_places=0, read_only=True)
    ceased_on = serializers.DateField(read_only=True)
    identity_source = serializers.CharField(read_only=True)
    identity_source_display = serializers.SerializerMethodField()
    identity_recorded_at = serializers.DateTimeField(source="created_at", read_only=True)
    member = serializers.SerializerMethodField()
    source_entry = serializers.SerializerMethodField()
    source_entry_sequence = serializers.SerializerMethodField()
    source_entry_kind = serializers.SerializerMethodField()
    corrects = serializers.SerializerMethodField()
    corrected_by = serializers.SerializerMethodField()
    source_effective_on = serializers.DateField(
        source="entry.effective_on", allow_null=True, read_only=True, default=None
    )
    returned_entry = serializers.UUIDField(source="returned_entry_id", allow_null=True, read_only=True, default=None)
    returned_on = serializers.DateField(allow_null=True, read_only=True, default=None)

    def get_identity_source_display(self, instance) -> str:
        return former_identity_label(instance.identity_source)

    def get_member(self, instance) -> str | None:
        value = getattr(instance, "member_id", None)
        return str(value) if value else None

    def get_source_entry(self, instance) -> str | None:
        value = getattr(instance, "entry_id", None)
        return str(value) if value else None

    def get_source_entry_sequence(self, instance) -> int | None:
        return instance.entry.sequence if getattr(instance, "entry_id", None) else None

    def get_source_entry_kind(self, instance) -> str | None:
        return instance.entry.kind if getattr(instance, "entry_id", None) else None

    def get_corrects(self, instance) -> str | None:
        value = instance.entry.corrects_id if getattr(instance, "entry_id", None) else None
        return str(value) if value else None

    def get_corrected_by(self, instance) -> str | None:
        value = getattr(instance.entry, "correction", None) if getattr(instance, "entry_id", None) else None
        return str(value.pk) if value else None
