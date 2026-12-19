from rest_framework import serializers

from tokens.models import (
    RegisterAward,
    RegisterAwardEnd,
    RegisterAwardVesting,
    RegisterAwardVestingReversal,
    RegisterMemberParticulars,
)
from tokens.serializers.register_decision import (
    EVIDENCE_FIELDS,
    PROPOSAL_MEMBER_FIELDS,
    RegisterMemberProposalCreateSerializer,
    RegisterOperationSerializer,
    prefixed_evidence_fields,
)
from tokens.services.register_awards import award_quantities, award_quantities_many

AWARD_EVENT_FIELDS = ("uuid", "company", "award")
FACT_TAIL_FIELDS = (
    "preparing_appointment",
    "prepared_by_name",
    "submitted_by",
    "created_at",
    "provided_by",
)


def _recipient_particulars(awards):
    pairs = {(award.company_id, award.member) for award in awards}
    if not pairs:
        return {}
    return {
        (company, member): (name, address)
        for company, member, name, address in RegisterMemberParticulars.objects.filter(
            member_id__in={member for _, member in pairs},
            member__company_id__in={company for company, _ in pairs},
        ).values_list("member__company_id", "member_id", "name", "residential_address")
    }


class RegisterAwardListSerializer(serializers.ListSerializer):
    def to_representation(self, data):
        awards = list(data)
        if not awards:
            return []
        quantities = award_quantities_many(awards)
        recipients = _recipient_particulars(awards)
        return [
            self.child._representation(award, quantities[award.pk], recipients.get((award.company_id, award.member)))
            for award in awards
        ]


class RegisterAwardCreateSerializer(RegisterMemberProposalCreateSerializer):
    terms_on = serializers.DateField()
    terms = serializers.CharField(max_length=1000)
    schedule = serializers.CharField(max_length=1000)
    agreement_evidence = serializers.UUIDField()


class RegisterAwardVestingCreateSerializer(RegisterOperationSerializer):
    award = serializers.UUIDField()
    shares = serializers.RegexField(regex=r"^[1-9][0-9]{0,77}$")
    vested_on = serializers.DateField()
    evidence = serializers.UUIDField()


class AwardFactSerializer(serializers.ModelSerializer):
    prepared_by_name = serializers.CharField(source="preparing_appointment.appointee_profile.full_name", read_only=True)
    provided_by = serializers.CharField(default="company", read_only=True)


class RegisterAwardSerializer(AwardFactSerializer):
    vested_shares = serializers.CharField(read_only=True)
    issued_shares = serializers.CharField(read_only=True)
    available_shares = serializers.CharField(read_only=True)
    ended_unvested_shares = serializers.CharField(read_only=True)
    ended_vested_shares = serializers.CharField(read_only=True)
    unvested_remaining_shares = serializers.CharField(read_only=True)
    remaining_unissued_shares = serializers.CharField(read_only=True)
    recipient_name = serializers.CharField(read_only=True)
    recipient_residential_address = serializers.CharField(read_only=True)

    class Meta:
        model = RegisterAward
        fields = [
            "uuid",
            "company",
            "token",
            *PROPOSAL_MEMBER_FIELDS,
            "terms_on",
            "terms",
            "schedule",
            *prefixed_evidence_fields("agreement"),
            *FACT_TAIL_FIELDS,
            "vested_shares",
            "issued_shares",
            "available_shares",
            "ended_unvested_shares",
            "ended_vested_shares",
            "unvested_remaining_shares",
            "remaining_unissued_shares",
            "recipient_name",
            "recipient_residential_address",
        ]
        read_only_fields = fields
        list_serializer_class = RegisterAwardListSerializer

    def _representation(self, instance, quantities, recipient):
        name, address = recipient or (instance.name, instance.residential_address)
        return {
            **super().to_representation(instance),
            **quantities,
            "recipient_name": name,
            "recipient_residential_address": address,
        }

    def to_representation(self, instance):
        held = RegisterMemberParticulars.objects.filter(
            member_id=instance.member, member__company_id=instance.company_id
        ).first()
        return self._representation(
            instance,
            award_quantities(instance),
            None if held is None else (held.name, held.residential_address),
        )


class RegisterAwardVestingSerializer(AwardFactSerializer):
    class Meta:
        model = RegisterAwardVesting
        fields = [
            *AWARD_EVENT_FIELDS,
            "shares",
            "vested_on",
            *EVIDENCE_FIELDS,
            *FACT_TAIL_FIELDS,
        ]
        read_only_fields = fields


class RegisterAwardEndCreateSerializer(RegisterOperationSerializer):
    award = serializers.UUIDField()
    unvested_shares = serializers.RegexField(regex=r"^(0|[1-9][0-9]{0,77})$")
    vested_shares = serializers.RegexField(regex=r"^(0|[1-9][0-9]{0,77})$")
    company_event_on = serializers.DateField()
    reason = serializers.CharField(max_length=1000)
    evidence = serializers.UUIDField()


class RegisterAwardVestingReversalCreateSerializer(RegisterOperationSerializer):
    vesting = serializers.UUIDField()
    reversed_shares = serializers.RegexField(regex=r"^[1-9][0-9]{0,77}$")
    company_event_on = serializers.DateField()
    reason = serializers.CharField(max_length=1000)
    evidence = serializers.UUIDField()


class RegisterAwardEndSerializer(AwardFactSerializer):
    class Meta:
        model = RegisterAwardEnd
        fields = [
            *AWARD_EVENT_FIELDS,
            "unvested_shares",
            "vested_shares",
            "company_event_on",
            "reason",
            *EVIDENCE_FIELDS,
            *FACT_TAIL_FIELDS,
        ]
        read_only_fields = fields


class RegisterAwardVestingReversalSerializer(AwardFactSerializer):
    class Meta:
        model = RegisterAwardVestingReversal
        fields = [
            *AWARD_EVENT_FIELDS,
            "vesting",
            "reversed_shares",
            "company_event_on",
            "reason",
            *EVIDENCE_FIELDS,
            *FACT_TAIL_FIELDS,
        ]
        read_only_fields = fields
