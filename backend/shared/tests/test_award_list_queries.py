from unittest.mock import patch

from django.db import connections
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITransactionTestCase

from shared.db import current_alias, use_operator
from shared.tests.core_fixtures import CoreFixtures
from tokens.models import RegisterAward
from tokens.serializers.register_award import RegisterAwardSerializer


class AwardListQueryTest(CoreFixtures, APITransactionTestCase):
    def test_award_lists_batch_quantities_and_recipient_particulars(self):
        invitation = self.client.post(
            "/api/v1/tokens/member-invitations/",
            self.invitation_payload(member=str(self.member.pk), intended_email=self.foreign.email),
            format="json",
        )
        self.assertEqual(invitation.status_code, 201, invitation.content)
        self.client.force_authenticate(self.foreign)
        accepted = self.client.post(
            "/api/v1/tokens/member-invitations/accept/",
            {
                "code": invitation.json()["code"],
                "user_account": str(self.foreign_profile.user_account.pk),
                "confirmation": True,
            },
            format="json",
        )
        self.assertEqual(accepted.status_code, 200, accepted.content)
        member_endpoint = f"/api/v1/tokens/member-records/{accepted.json()['uuid']}/"
        awards_endpoint = f"/api/v1/tokens/register-awards/?company={self.company.pk}&page_size=50"
        self.client.force_authenticate(self.owner)

        def create_award(index):
            self.client.force_authenticate(self.owner)
            response = self.client.post(
                "/api/v1/tokens/register-awards/",
                self.award_payload(
                    member=str(self.member.pk),
                    new_member=False,
                    name="",
                    residential_address="",
                    shares="10",
                    terms=f"Synthetic award {index}",
                    schedule=f"Synthetic schedule {index}",
                ),
                format="json",
            )
            self.assertEqual(response.status_code, 201, response.content)
            return response.json()["uuid"]

        def measure():
            self.client.force_authenticate(self.owner)
            with CaptureQueriesContext(connections[current_alias()]) as company_queries:
                listed = self.client.get(awards_endpoint)
            self.assertEqual(listed.status_code, 200, listed.content)
            self.client.force_authenticate(self.foreign)
            with CaptureQueriesContext(connections[current_alias()]) as member_queries:
                own = self.client.get(member_endpoint)
            self.assertEqual(own.status_code, 200, own.content)
            return (
                len(company_queries.captured_queries),
                len(member_queries.captured_queries),
                listed.json(),
                own.json()["awards"],
            )

        first_award = create_award(0)
        first_company, first_member, _, _ = measure()
        for index in range(1, 20):
            create_award(index)
        company_count, member_count, listed, member_awards = measure()
        self.assertEqual((company_count, member_count), (first_company, first_member))
        self.assertEqual(listed["count"], 20)
        self.assertEqual(len(member_awards), 20)
        row = next(item for item in listed["results"] if item["uuid"] == first_award)
        self.client.force_authenticate(self.owner)
        detail = self.client.get(f"/api/v1/tokens/register-awards/{first_award}/")
        self.assertEqual(detail.status_code, 200, detail.content)
        detail_json = detail.json()
        for field in (
            "vestedShares",
            "issuedShares",
            "availableShares",
            "endedUnvestedShares",
            "endedVestedShares",
            "unvestedRemainingShares",
            "remainingUnissuedShares",
            "recipientName",
            "recipientResidentialAddress",
        ):
            self.assertEqual(row[field], detail_json[field], field)
        with use_operator():
            award = RegisterAward.objects.get(pk=first_award)
        award.name = "Retained award name"
        award.residential_address = "Retained award address"
        with patch("tokens.serializers.register_award._recipient_particulars", return_value={}) as recipient_lookup:
            fallback = RegisterAwardSerializer([award], many=True).data[0]
        recipient_lookup.assert_called_once()
        self.assertEqual(
            (fallback["recipient_name"], fallback["recipient_residential_address"]),
            ("Retained award name", "Retained award address"),
        )
