from rest_framework import serializers

from tokens.serializers.ownership import (
    CompanyOwnershipSummarySerializer,
    OwnershipClassSerializer,
)


class MemberRecordCompanySerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    name = serializers.CharField()
    acn = serializers.CharField()


class MemberRecordClassSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    name = serializers.CharField()
    symbol = serializers.CharField()
    shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    entered_on = serializers.DateField()
    ceased_on = serializers.DateField(allow_null=True)
    amount_paid = serializers.DecimalField(max_digits=78, decimal_places=2, allow_null=True)


class MemberRecordVestingSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    vested_on = serializers.DateField()


class MemberRecordAwardEndSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    unvested_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    vested_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    company_event_on = serializers.DateField()
    reason = serializers.CharField()
    created_at = serializers.DateTimeField()


class MemberRecordAwardVestingReversalSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    vesting = serializers.UUIDField()
    reversed_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    company_event_on = serializers.DateField()
    reason = serializers.CharField()
    created_at = serializers.DateTimeField()


class MemberRecordAwardSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    token = serializers.UUIDField()
    shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    terms_on = serializers.DateField()
    terms = serializers.CharField()
    schedule = serializers.CharField()
    vested_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    issued_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    available_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    ended_unvested_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    ended_vested_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    unvested_remaining_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    remaining_unissued_shares = serializers.DecimalField(max_digits=78, decimal_places=0)
    vestings = MemberRecordVestingSerializer(many=True)
    ends = MemberRecordAwardEndSerializer(many=True)
    vesting_reversals = MemberRecordAwardVestingReversalSerializer(many=True)


class MemberOwnershipClassSerializer(OwnershipClassSerializer):
    own_shares = serializers.CharField(allow_null=True)


class MemberOwnershipSummarySerializer(CompanyOwnershipSummarySerializer):
    classes = MemberOwnershipClassSerializer(many=True)


class MemberRecordSerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    member = serializers.UUIDField()
    company = MemberRecordCompanySerializer()
    name = serializers.CharField()
    residential_address = serializers.CharField()
    identity_source = serializers.ChoiceField(choices=["company_recorded"])
    classes = MemberRecordClassSerializer(many=True)
    awards = MemberRecordAwardSerializer(many=True)
    ownership = MemberOwnershipSummarySerializer(allow_null=True)


class MemberRecordEntrySerializer(serializers.Serializer):
    uuid = serializers.UUIDField()
    sequence = serializers.IntegerField()
    kind = serializers.CharField()
    effective_on = serializers.DateField()
    company_event_on = serializers.DateField(allow_null=True)
    delta = serializers.DecimalField(max_digits=78, decimal_places=0)
    created_at = serializers.DateTimeField()
    corrects = serializers.UUIDField(allow_null=True)
    corrected_by = serializers.UUIDField(allow_null=True)


class MemberRecordEntriesSerializer(serializers.Serializer):
    entries = MemberRecordEntrySerializer(many=True)
