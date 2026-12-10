from unittest.mock import patch
from urllib.parse import urlencode
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, ProgrammingError, connections
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from django.urls import Resolver404, resolve
from django.utils import timezone
from procrastinate.contrib.django.models import ProcrastinateJob
from rest_framework.test import APIClient, APITransactionTestCase

from authentication.classes import HybridJWTAuthentication
from companies.models import Company
from companies.services.administration import company_operation
from companies.services.team import revoke_company_appointment
from shared.db import (
    APP_ALIAS,
    MIGRATE_ALIAS,
    OPERATOR_ALIAS,
    atomic,
    principal_of,
    reset_principal,
    set_principal,
    use_operator,
)
from shared.tasks.queue import defer
from shared.tests.core_fixtures import (
    PASSWORD,
    CoreFixtures,
    import_payload,
    populated_register,
    retained_evidence,
)
from tokens.models import (
    ClassRightsRevision,
    MemberAssociation,
    MemberAssociationRevocation,
    MemberInvitation,
    RegisterAgreement,
    RegisterAllotment,
    RegisterAllotmentDecision,
    RegisterAward,
    RegisterAwardEnd,
    RegisterAwardVesting,
    RegisterAwardVestingReversal,
    RegisterContribution,
    RegisterEvidenceKind,
    RegisterGrant,
    RegisterPosition,
    ShareToken,
)
from users.models import Notification, UserProfile
from users.serializers import UserProfileSerializer
from users.services.profile import save_profile
from users.tasks.notifications import send_push_notification


class Unguarded(UserProfileSerializer):
    class Meta(UserProfileSerializer.Meta):
        read_only_fields = ("uuid",)


@override_settings(RLS_AMBIENT_ALIAS=APP_ALIAS, RLS_ROLE_PER_REQUEST=False)
class ScopedAccessTest(CoreFixtures, APITransactionTestCase):
    databases = {"default", "app", "operator"}

    def sign_in(self, user):
        self.client.force_authenticate(user=None)
        response = self.client.post("/api/signin/", {"email": user.email, "password": PASSWORD}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIn("access", response.cookies)
        with connections[APP_ALIAS].cursor() as cursor:
            cursor.execute(
                "SELECT session_user, current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user"
            )
            self.assertEqual(cursor.fetchone(), (settings.RLS_ROLES["app"], settings.RLS_ROLES["app"], False, False))
        self.addCleanup(reset_principal, APP_ALIAS)

    def test_real_app_login_keeps_its_session_and_clears_the_request_principal(self):
        with (
            patch.object(HybridJWTAuthentication, "authenticate", side_effect=AssertionError("Credentials checked")),
            override_settings(
                STORAGES={"staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
            ),
        ):
            credentials = {"email": self.owner.email, "password": PASSWORD}
            form = APIClient().post(
                "/api/signin/", urlencode(credentials), content_type="application/x-www-form-urlencoded"
            )
            self.assertEqual(form.status_code, 415, form.content)
            multipart = APIClient().post("/api/signin/", credentials, format="multipart")
            self.assertEqual(multipart.status_code, 415, multipart.content)
            signout = APIClient().post("/api/signout/", {"refresh": "synthetic"}, format="multipart")
            self.assertEqual(signout.status_code, 415, signout.content)
            protected = APIClient().post("/api/signout-all/", {}, format="multipart", HTTP_ACCEPT="text/html")
            self.assertEqual(protected.status_code, 415, protected.content)
            unsupported_accept = APIClient().post(
                "/api/signin/", credentials, format="multipart", HTTP_ACCEPT="application/xml"
            )
            self.assertEqual(unsupported_accept.status_code, 415, unsupported_accept.content)
        with self.assertRaises(Resolver404):
            resolve("/api-auth/login/")
        with CaptureQueriesContext(connections[APP_ALIAS]) as queries:
            self.sign_in(self.owner)
        self.assertTrue(any('"users_userprofile"' in item["sql"] for item in queries))
        privileges = ["SELECT", "INSERT", "UPDATE", "DELETE"]
        migration_connection = connections[MIGRATE_ALIAS]
        unused_tables = (
            "auth_group",
            "auth_group_permissions",
            "auth_permission",
            "authentication_customuser_groups",
            "authentication_customuser_user_permissions",
            "django_admin_log",
            "django_content_type",
            "procrastinate_periodic_defers",
            "procrastinate_workers",
        )
        unused_privilege_query = (
            "SELECT has_table_privilege(current_user, 'public.' || table_name, privilege) "
            "FROM unnest(%s::text[]) AS tables(table_name) CROSS JOIN unnest(%s::text[]) AS privileges(privilege)"
        )

        def assert_unused_tables_private():
            with connections[APP_ALIAS].cursor() as cursor:
                cursor.execute(unused_privilege_query, [list(unused_tables), privileges])
                self.assertEqual(cursor.fetchall(), [(False,)] * 36)
            with connections[OPERATOR_ALIAS].cursor() as cursor:
                cursor.execute(unused_privilege_query, [list(unused_tables), privileges])
                self.assertEqual(cursor.fetchall(), [(True,)] * 36)
            for table in unused_tables:
                with self.subTest(table=table):
                    query = f"SELECT 1 FROM public.{migration_connection.ops.quote_name(table)} LIMIT 1"
                    with self.assertRaises(ProgrammingError) as read:
                        with connections[APP_ALIAS].cursor() as cursor:
                            cursor.execute(query)
                    self.assertEqual(read.exception.__cause__.sqlstate, "42501")
                    with connections[OPERATOR_ALIAS].cursor() as cursor:
                        cursor.execute(query)

        assert_unused_tables_private()
        response = self.client.get("/api/auth/verify/")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertTrue(response.json()["valid"])
        self.assertIn(principal_of(APP_ALIAS), (None, ""))
        anonymous = APIClient().get(f"/api/user-profiles/{self.profile.pk}/")
        self.assertEqual(anonymous.status_code, 401, anonymous.content)
        self.assertIn(principal_of(APP_ALIAS), (None, ""))

        def queue_before_commit():
            set_principal(self.owner.pk, APP_ALIAS)
            try:
                notice = Notification.objects.using(APP_ALIAS).create(
                    user=self.owner, title="Synthetic notice", body="Synthetic queued notice"
                )
                job_id = defer(
                    send_push_notification,
                    user_id=str(self.owner.pk),
                    title=notice.title,
                    body=notice.body,
                    data={"record": str(notice.pk)},
                    notification_type="general",
                )
            finally:
                reset_principal(APP_ALIAS)
            job = ProcrastinateJob.objects.using(APP_ALIAS).get(pk=job_id)
            self.assertEqual(
                (job.task_name, job.queue_name, job.args["user_id"]),
                (send_push_notification.name, send_push_notification.queue, str(self.owner.pk)),
            )
            self.assertFalse(Notification.objects.using(OPERATOR_ALIAS).filter(pk=notice.pk).exists())
            self.assertFalse(ProcrastinateJob.objects.using(OPERATOR_ALIAS).filter(pk=job_id).exists())
            return notice.pk, job_id

        with self.assertRaisesMessage(RuntimeError, "Roll back the synthetic notice"), atomic(using=APP_ALIAS):
            rolled_back_notice, rolled_back_job = queue_before_commit()
            raise RuntimeError("Roll back the synthetic notice")
        self.assertFalse(Notification.objects.using(OPERATOR_ALIAS).filter(pk=rolled_back_notice).exists())
        self.assertFalse(ProcrastinateJob.objects.using(OPERATOR_ALIAS).filter(pk=rolled_back_job).exists())
        with atomic(using=APP_ALIAS):
            committed_notice, committed_job = queue_before_commit()
        self.assertTrue(Notification.objects.using(OPERATOR_ALIAS).filter(pk=committed_notice).exists())
        self.assertTrue(ProcrastinateJob.objects.using(OPERATOR_ALIAS).filter(pk=committed_job).exists())

        with use_operator():
            self.profile.is_signup_completed = False
            self.profile.save(update_fields=["is_signup_completed"])
        self.sign_in(self.owner)
        resumed = self.client.get("/api/user-profiles/")
        self.assertEqual(resumed.status_code, 200, resumed.content)
        self.assertEqual(resumed.json()["results"][0]["uuid"], str(self.profile.pk))
        self.assertFalse(resumed.json()["results"][0]["isSignupCompleted"])
        self.assertTrue(self.client.get("/api/auth/verify/").json()["valid"])
        rejected = APIClient().post(
            "/api/signin/", {"email": self.owner.email, "password": "wrong-password"}, format="json"
        )
        self.assertEqual(rejected.status_code, 400, rejected.content)
        self.assertNotIn("access", rejected.cookies)
        repeated = APIClient().post(
            "/api/signup/",
            {"email": self.owner.email, "password": "wrong-password", "passwordConfirm": "wrong-password"},
            format="json",
        )
        self.assertEqual(repeated.status_code, 400, repeated.content)
        self.assertEqual(repeated.json(), {"email": ["Email already registered"]})
        self.assertNotIn("access", repeated.cookies)
        with use_operator():
            self.owner.refresh_from_db()
            self.profile.refresh_from_db()
            self.assertTrue(self.owner.check_password(PASSWORD))
            self.assertFalse(self.profile.is_signup_completed)
            self.owner.is_email_verified = False
            self.owner.save(update_fields=["is_email_verified"])
        unverified = APIClient().post("/api/signin/", {"email": self.owner.email, "password": PASSWORD}, format="json")
        self.assertEqual(unverified.status_code, 400, unverified.content)
        self.assertNotIn("access", unverified.cookies)
        self.assertIn("Verify your email", str(unverified.json()))
        with use_operator():
            self.owner.is_active = False
            self.owner.save(update_fields=["is_active"])
            incomplete = get_user_model().objects.create_user(
                email="missing-profile@example.test", password=PASSWORD, is_active=True, is_email_verified=True
            )
        disabled = APIClient().post("/api/signin/", {"email": self.owner.email, "password": PASSWORD}, format="json")
        self.assertEqual(disabled.status_code, 400, disabled.content)
        self.assertNotIn("access", disabled.cookies)
        missing = APIClient().post("/api/signin/", {"email": incomplete.email, "password": PASSWORD}, format="json")
        self.assertEqual(missing.status_code, 400, missing.content)
        self.assertNotIn("access", missing.cookies)
        self.assertIn(principal_of(APP_ALIAS), (None, ""))

    def test_own_profile_edit_and_foreign_api_database_reads_and_writes_are_isolated(self):
        self.sign_in(self.owner)
        response = self.client.patch(
            f"/api/user-profiles/{self.profile.pk}/",
            {"fullName": "Synthetic Updated Member", "residentialAddress": "4 Example Street, Sydney NSW 2000"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        foreign = self.client.patch(
            f"/api/user-profiles/{self.foreign_profile.pk}/", {"fullName": "Forged"}, format="json"
        )
        self.assertEqual(foreign.status_code, 404, foreign.content)
        listed = self.client.get("/api/user-profiles/")
        self.assertEqual(listed.status_code, 200, listed.content)
        self.assertIn(str(self.profile.pk), str(listed.json()))
        self.assertNotIn(str(self.foreign_profile.pk), str(listed.json()))
        set_principal(self.owner.pk, APP_ALIAS)
        self.assertEqual(list(UserProfile.objects.using(APP_ALIAS).values_list("pk", flat=True)), [self.profile.pk])
        self.assertEqual(
            UserProfile.objects.using(APP_ALIAS).filter(pk=self.foreign_profile.pk).update(full_name="Forged"), 0
        )
        reset_principal(APP_ALIAS)
        with use_operator():
            self.profile.refresh_from_db()
            self.foreign_profile.refresh_from_db()
            bypassed = Unguarded(self.foreign_profile, data={"full_name": "Forged"}, partial=True)
            self.assertTrue(bypassed.is_valid(), bypassed.errors)
            with self.assertRaises(IntegrityError):
                save_profile(self.owner, bypassed)
            self.profile.refresh_from_db()
            self.foreign_profile.refresh_from_db()
        self.assertEqual(self.profile.full_name, "Synthetic Updated Member")
        self.assertEqual(self.foreign_profile.full_name, "Synthetic core-foreign")

    def test_register_import_and_member_reads_bind_the_exact_company_in_api_and_database(self):
        with use_operator():
            token = ShareToken.objects.create(company=self.company, name="Imported ordinary", symbol="NEW")
        payload = import_payload(self.owner, self.appointment, token)
        foreign_token, foreign_member = populated_register(
            self.foreign, self.foreign_company, self.foreign_appointment, "FOREIGN"
        )
        self.sign_in(self.owner)
        class_path = f"/api/v1/tokens/{token.pk}/"
        details = self.client.get(class_path)
        self.assertEqual(details.status_code, 200, details.content)
        changed = self.client.patch(
            class_path,
            {
                "name": "Imported current ordinary",
                "symbol": token.symbol,
                "tokenType": token.token_type,
                "expectedUpdatedAt": details.json()["updatedAt"],
            },
            format="json",
        )
        self.assertEqual(changed.status_code, 200, changed.content)
        foreign_change = self.client.patch(
            f"/api/v1/tokens/{foreign_token.pk}/",
            {
                "name": "Forged",
                "symbol": "OTHER",
                "tokenType": "ordinary",
                "expectedUpdatedAt": foreign_token.updated_at.isoformat(),
            },
            format="json",
        )
        self.assertEqual(foreign_change.status_code, 404, foreign_change.content)
        set_principal(self.owner.pk, APP_ALIAS)
        try:
            with self.assertRaises(IntegrityError), atomic(APP_ALIAS):
                ShareToken.objects.using(APP_ALIAS).filter(pk=token.pk).update(name="Forged direct edit")
        finally:
            reset_principal(APP_ALIAS)
        unused = self.client.post(
            "/api/v1/tokens/",
            {"company": str(self.company.pk), "name": "Unused class", "symbol": "UNUSD"},
            format="json",
        )
        self.assertEqual(unused.status_code, 201, unused.content)
        removed = self.client.delete(
            f"/api/v1/tokens/{unused.json()['uuid']}/?" + urlencode({"expected_updated_at": unused.json()["updatedAt"]})
        )
        self.assertEqual(removed.status_code, 204, removed.content)
        response = self.client.post("/api/v1/tokens/register-imports/", payload, format="json")
        self.assertEqual(response.status_code, 201, response.content)
        identifier = response.json()["uuid"]
        self.decision("/api/v1/tokens/register-imports/", identifier, "approve")
        self.decision("/api/v1/tokens/register-imports/", identifier, "apply")
        own = self.client.get(f"/api/v1/tokens/{token.pk}/holders/")
        self.assertEqual(own.status_code, 200, own.content)
        self.assertIn("Synthetic Member", str(own.json()))
        summary = self.client.get("/api/v1/tokens/ownership/", {"company": str(self.company.pk)})
        self.assertEqual(summary.status_code, 200, summary.content)
        self.assertNotIn(str(foreign_token.pk), str(summary.json()))
        hidden_summary = self.client.get("/api/v1/tokens/ownership/", {"company": str(self.foreign_company.pk)})
        self.assertEqual(hidden_summary.status_code, 404, hidden_summary.content)
        hidden_holders = self.client.get(f"/api/v1/tokens/{foreign_token.pk}/ownership-holders/", {"sequence": 1})
        self.assertEqual(hidden_holders.status_code, 404, hidden_holders.content)
        rights_endpoint = f"/api/v1/tokens/{token.pk}/class-rights/"
        class_document = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.CLASS_RIGHTS)
        rights_payload = {
            "appointment": str(self.appointment.pk),
            "idempotency_key": str(uuid4()),
            "previous_revision": 0,
            "summary": "Private synthetic class terms",
            "document_reference": "Synthetic constitution, clause 4",
            "documents": [str(class_document.pk)],
        }
        rights = self.client.post(rights_endpoint, rights_payload, format="json")
        self.assertEqual(rights.status_code, 201, rights.content)
        class_file_endpoint = f"/api/v1/tokens/{token.pk}/class-rights-file/"
        class_file_query = {"revision": rights.json()["uuid"], "evidence": str(class_document.pk)}
        class_file = self.client.get(class_file_endpoint, class_file_query)
        self.assertEqual(class_file.status_code, 200)
        self.assertTrue(b"".join(class_file.streaming_content))
        hidden = self.client.get(f"/api/v1/tokens/{foreign_token.pk}/holders/")
        self.assertEqual(hidden.status_code, 404, hidden.content)
        foreign_rights_endpoint = f"/api/v1/tokens/{foreign_token.pk}/class-rights/"
        self.assertEqual(self.client.get(foreign_rights_endpoint).status_code, 404)
        self.assertEqual(self.client.post(foreign_rights_endpoint, rights_payload, format="json").status_code, 404)
        award = self.award_payload()
        recorded = self.client.post("/api/v1/tokens/register-awards/", award, format="json")
        self.assertEqual(recorded.status_code, 201, recorded.content)
        foreign_evidence = retained_evidence(self.foreign, self.foreign_appointment, RegisterEvidenceKind.SUPPORTING)
        foreign_award = {
            **award,
            "operation_id": str(uuid4()),
            "appointment": str(self.foreign_appointment.pk),
            "token_id": str(foreign_token.pk),
            "member": str(uuid4()),
            "name": "Private foreign employee",
            "residential_address": "Private foreign address",
            "agreement_evidence": str(foreign_evidence.pk),
        }
        self.sign_in(self.foreign)
        self.assertEqual(self.client.get(rights_endpoint).status_code, 404)
        self.assertEqual(self.client.get(class_file_endpoint, class_file_query).status_code, 404)
        self.assertEqual(self.client.post(rights_endpoint, rights_payload, format="json").status_code, 404)
        recorded = self.client.post("/api/v1/tokens/register-awards/", foreign_award, format="json")
        self.assertEqual(recorded.status_code, 201, recorded.content)
        hidden = self.client.get(f"/api/v1/tokens/{self.token.pk}/register/members/")
        self.assertEqual(hidden.status_code, 404, hidden.content)
        self.sign_in(self.owner)
        selections = self.client.get(f"/api/v1/tokens/{self.token.pk}/register/members/")
        self.assertEqual(selections.json()["awardRecipients"], [])
        self.assertEqual(
            [
                (row["name"], row["onRegister"])
                for row in selections.json()["members"]
                if row["member"] == award["member"]
            ],
            [(award["name"], False)],
        )
        self.assertNotIn(foreign_award["member"], str(selections.json()))
        with use_operator():
            identity_token = ShareToken.objects.create(
                company=self.company, name="Scoped copied holding", symbol="IDENTITY"
            )
        foreign_identity = import_payload(
            self.owner, self.appointment, identity_token, member_id=foreign_award["member"]
        )
        foreign_identity["members"][0].update(
            name=foreign_award["name"], residential_address=foreign_award["residential_address"]
        )
        refused = self.client.post("/api/v1/tokens/register-imports/", foreign_identity, format="json")
        self.assertEqual(refused.status_code, 400, refused.content)
        self.assertNotIn(foreign_award["name"], str(refused.json()))
        self.sign_in(self.foreign)
        duplicated = self.client.post(
            "/api/v1/tokens/register-awards/",
            {**foreign_award, "operation_id": str(uuid4()), "member": award["member"]},
            format="json",
        )
        self.assertEqual(duplicated.status_code, 400, duplicated.content)
        self.assertNotIn(award["name"], str(duplicated.json()))
        self.sign_in(self.owner)
        self.assertNotIn(
            foreign_award["name"], str(self.client.get(f"/api/v1/tokens/{self.token.pk}/register/members/").json())
        )
        set_principal(self.owner.pk, APP_ALIAS)
        self.assertEqual(
            RegisterPosition.objects.using(APP_ALIAS).filter(member_id=payload["members"][0]["member"]).count(), 1
        )
        self.assertEqual(RegisterPosition.objects.using(APP_ALIAS).filter(member=foreign_member).count(), 0)
        with self.assertRaises(ProgrammingError), atomic(using=APP_ALIAS):
            list(RegisterAward.objects.using(APP_ALIAS).values("member", "name", "residential_address"))
        with self.assertRaises(ProgrammingError), atomic(using=APP_ALIAS):
            RegisterAward.objects.using(APP_ALIAS).filter(member=foreign_award["member"]).update(name="Forged")
        with self.assertRaises(ProgrammingError), atomic(using=APP_ALIAS):
            list(ClassRightsRevision.objects.using(APP_ALIAS).values("summary"))
        with self.assertRaises(ProgrammingError), atomic(using=APP_ALIAS):
            ClassRightsRevision.objects.using(APP_ALIAS).filter(pk=rights.json()["uuid"]).update(summary="Forged")
        reset_principal(APP_ALIAS)

    def test_foreign_company_cannot_approve_issue_or_write_the_private_grant(self):
        identifier = self.prepare_grant()
        award = self.award_payload()
        recorded = self.client.post("/api/v1/tokens/register-awards/", award, format="json")
        self.assertEqual(recorded.status_code, 201, recorded.content)
        vesting = self.vesting_payload(award["operation_id"])
        recorded_vesting = self.client.post("/api/v1/tokens/register-award-vestings/", vesting, format="json")
        self.assertEqual(recorded_vesting.status_code, 201, recorded_vesting.content)
        ending = {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "award": award["operation_id"],
            "unvested_shares": "1",
            "vested_shares": "0",
            "company_event_on": timezone.now().date().isoformat(),
            "reason": "Company ending",
            "evidence": vesting["evidence"],
        }
        ended = self.client.post("/api/v1/tokens/register-award-ends/", ending, format="json")
        self.assertEqual(ended.status_code, 201, ended.content)
        reversal = {
            "operation_id": str(uuid4()),
            "appointment": str(self.appointment.pk),
            "vesting": vesting["operation_id"],
            "reversed_shares": "1",
            "company_event_on": timezone.now().date().isoformat(),
            "reason": "Correct vesting",
            "evidence": vesting["evidence"],
        }
        reversed_fact = self.client.post("/api/v1/tokens/register-award-vesting-reversals/", reversal, format="json")
        self.assertEqual(reversed_fact.status_code, 201, reversed_fact.content)
        allotment = self.allotment_payload()
        capital = self.client.post("/api/v1/tokens/register-allotments/", allotment, format="json")
        self.assertEqual(capital.status_code, 201, capital.content)
        capital_detail = f"/api/v1/tokens/register-allotments/{allotment['operation_id']}/"
        reviewed = self.client.post(
            f"{capital_detail}decision-preview/",
            {"appointment": str(self.appointment.pk), "kind": "approve"},
            format="json",
        )
        self.assertEqual(reviewed.status_code, 200, reviewed.content)
        self.assertEqual(
            reviewed.json()["currentHolders"],
            [{"member": str(self.member.pk), "name": "Synthetic Member", "shares": "100"}],
        )
        for suffix in ("", "file/", "agreement-file/", "receipt-file/"):
            healthy = self.client.get(f"{capital_detail}{suffix}")
            self.assertEqual(healthy.status_code, 200, getattr(healthy, "content", b""))
            healthy.close()
        sharing = self.client.patch(
            f"/api/v1/companies/{self.company.pk}/", {"share_ownership_with_members": True}, format="json"
        )
        self.assertEqual(sharing.status_code, 200, sharing.content)
        self.assertEqual(sharing.json()["ownershipSharingChangedBy"], self.owner.pk)
        with company_operation(self.owner, self.company.pk, "edit"), self.assertRaises(IntegrityError), atomic():
            Company.objects.filter(pk=self.company.pk).update(ownership_sharing_changed_by=self.foreign)
        invitation_payload = self.invitation_payload()
        invitation = self.client.post("/api/v1/tokens/member-invitations/", invitation_payload, format="json")
        self.assertEqual(invitation.status_code, 201, invitation.content)
        with use_operator():
            foreign_account_id = str(self.foreign_profile.user_account.pk)
            own_account_id = str(self.profile.user_account.pk)
        acceptance = {
            "code": invitation.json()["code"],
            "user_account": foreign_account_id,
            "confirmation": True,
        }
        wrong_recipient = self.client.post(
            "/api/v1/tokens/member-invitations/accept/",
            {**acceptance, "user_account": own_account_id},
            format="json",
        )
        self.assertEqual(wrong_recipient.status_code, 400, wrong_recipient.content)
        self.sign_in(self.foreign)
        forged_account = self.client.post(
            "/api/v1/tokens/member-invitations/accept/",
            {**acceptance, "user_account": own_account_id},
            format="json",
        )
        self.assertEqual(forged_account.status_code, 404, forged_account.content)
        accepted = self.client.post("/api/v1/tokens/member-invitations/accept/", acceptance, format="json")
        self.assertEqual(accepted.status_code, 200, accepted.content)
        association_id = accepted.json()["uuid"]
        own = self.client.get(f"/api/v1/tokens/member-records/{association_id}/")
        self.assertEqual(own.status_code, 200, own.content)
        self.assertEqual(own.json()["classes"][0]["shares"], "100")
        self.assertEqual(own.json()["ownership"]["classes"][0]["ownShares"], "100")
        self.assertEqual(own.json()["ownership"]["issuedSupply"], "100")
        denied_sharing = self.client.patch(
            f"/api/v1/companies/{self.company.pk}/", {"share_ownership_with_members": False}, format="json"
        )
        self.assertEqual(denied_sharing.status_code, 404, denied_sharing.content)
        set_principal(self.foreign.pk, APP_ALIAS)
        self.assertEqual(
            Company.objects.using(APP_ALIAS).filter(pk=self.company.pk).update(share_ownership_with_members=False),
            0,
        )
        reset_principal(APP_ALIAS)
        self.assertEqual(self.client.get("/api/v1/tokens/member-invitations/").json()["count"], 0)
        self.assertEqual(
            self.client.get(f"/api/v1/tokens/member-invitations/{invitation_payload['operation_id']}/").status_code, 404
        )
        with use_operator(), self.assertRaises(IntegrityError), atomic():
            MemberAssociation.objects.filter(pk=association_id).update(member=uuid4())
        set_principal(self.foreign.pk, APP_ALIAS)
        for model in (MemberInvitation, MemberAssociation, MemberAssociationRevocation):
            with self.assertRaises(ProgrammingError) as read:
                model.objects.using(APP_ALIAS).count()
            self.assertEqual(read.exception.__cause__.sqlstate, "42501")
        reset_principal(APP_ALIAS)
        company_certificate = self.client.get(f"/api/v1/tokens/{self.token.pk}/register/certificate/?sequence=1")
        self.assertEqual(company_certificate.status_code, 404, company_certificate.content)
        company_pack = self.client.post(
            f"/api/v1/companies/{self.company.pk}/pack/",
            {
                "appointment": str(self.foreign_appointment.pk),
                "instruction": "FOREIGN-COMPANY-PACK",
                "recipient": "Foreign recipient",
            },
            format="json",
        )
        self.assertEqual(company_pack.status_code, 404, company_pack.content)
        response = self.client.post(
            f"/api/v1/tokens/register-grants/{identifier}/decision-preview/",
            {"appointment": str(self.foreign_appointment.pk), "kind": "approve"},
            format="json",
        )
        self.assertEqual(response.status_code, 404, response.content)
        linked = self.client.post("/api/v1/tokens/register-grants/", self.linked_grant_payload(award), format="json")
        self.assertEqual(linked.status_code, 404, linked.content)
        self.assertNotIn(award["agreement_evidence"], str(linked.json()))
        creation = self.client.post("/api/v1/tokens/register-grants/", self.grant_payload(), format="json")
        self.assertEqual(creation.status_code, 404, creation.content)
        for endpoint, payload in (
            ("register-awards", award),
            ("register-award-vestings", vesting),
            ("register-award-ends", ending),
            ("register-award-vesting-reversals", reversal),
        ):
            detail = f"/api/v1/tokens/{endpoint}/{payload['operation_id']}/"
            self.assertEqual(self.client.get(detail).status_code, 404)
            self.assertEqual(self.client.get(f"{detail}file/").status_code, 404)
            rejected = self.client.post(f"/api/v1/tokens/{endpoint}/", payload, format="json")
            self.assertEqual(rejected.status_code, 404, rejected.content)
        set_principal(self.foreign.pk, APP_ALIAS)
        self.assertEqual(RegisterGrant.objects.using(APP_ALIAS).filter(pk=identifier).count(), 0)
        self.assertEqual(RegisterGrant.objects.using(APP_ALIAS).filter(pk=identifier).update(status="applied"), 0)
        for model, payload in (
            (RegisterAward, award),
            (RegisterAwardVesting, vesting),
            (RegisterAwardEnd, ending),
            (RegisterAwardVestingReversal, reversal),
        ):
            with self.assertRaises(ProgrammingError) as read:
                model.objects.using(APP_ALIAS).filter(pk=payload["operation_id"]).count()
            self.assertEqual(read.exception.__cause__.sqlstate, "42501")
            with self.assertRaises(ProgrammingError) as write:
                model.objects.using(APP_ALIAS).filter(pk=payload["operation_id"]).update(
                    company_id=self.foreign_company.pk
                )
            self.assertEqual(write.exception.__cause__.sqlstate, "42501")
        for suffix in ("", "file/", "agreement-file/", "receipt-file/"):
            self.assertEqual(self.client.get(f"{capital_detail}{suffix}").status_code, 404)
        foreign_preview = self.client.post(
            f"{capital_detail}decision-preview/",
            {"appointment": str(self.foreign_appointment.pk), "kind": "approve"},
            format="json",
        )
        self.assertEqual(foreign_preview.status_code, 404, foreign_preview.content)
        for model in (RegisterAgreement, RegisterContribution, RegisterAllotment, RegisterAllotmentDecision):
            with self.assertRaises(ProgrammingError) as private_read:
                model.objects.using(APP_ALIAS).count()
            self.assertEqual(private_read.exception.__cause__.sqlstate, "42501")
        reset_principal(APP_ALIAS)
        with use_operator():
            self.assertIsNone(RegisterGrant.objects.get(pk=identifier).register_entry_id)
            self.assertEqual(RegisterPosition.objects.get(member=self.member).shares, 100)
        self.sign_in(self.owner)
        set_principal(self.owner.pk, APP_ALIAS)
        for model in (RegisterAgreement, RegisterContribution, RegisterAllotment, RegisterAllotmentDecision):
            with self.assertRaises(ProgrammingError) as owner_read:
                model.objects.using(APP_ALIAS).count()
            self.assertEqual(owner_read.exception.__cause__.sqlstate, "42501")
        reset_principal(APP_ALIAS)
        self.assertEqual(self.client.get(f"/api/v1/tokens/member-records/{association_id}/").status_code, 404)

        def register_reads():
            return (
                [row["uuid"] for row in self.client.get("/api/v1/tokens/register/").json()["results"]],
                self.client.get(f"/api/v1/tokens/{self.token.pk}/holders/").status_code,
                self.client.get(f"/api/v1/tokens/{self.token.pk}/register/members/").status_code,
                self.client.get("/api/v1/tokens/register-imports/").json()["count"] > 0,
                self.client.get("/api/v1/tokens/ownership/", {"company": str(self.company.pk)}).status_code,
            )

        appointed = register_reads()
        self.assertIn(str(self.token.pk), appointed[0])
        self.assertEqual(appointed[1:], (200, 200, True, 200))
        self.appoint_admin()
        revoke_company_appointment(requester=self.owner, appointment_id=self.appointment.pk)
        self.assertEqual(register_reads(), ([], 404, 404, False, 404))
        for suffix in ("", "file/", "agreement-file/", "receipt-file/"):
            self.assertEqual(self.client.get(f"{capital_detail}{suffix}").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/tokens/register-allotments/").json()["count"], 0)
        self.assertEqual(self.client.get("/api/v1/tokens/member-invitations/").json()["count"], 0)
        self.assertEqual(self.client.get("/api/v1/tokens/member-associations/").json()["count"], 0)
        revoked_certificate = self.client.get(f"/api/v1/tokens/{self.token.pk}/register/certificate/?sequence=1")
        self.assertEqual(revoked_certificate.status_code, 404, revoked_certificate.content)
        revoked_pack = self.client.post(
            f"/api/v1/companies/{self.company.pk}/pack/",
            {
                "appointment": str(self.appointment.pk),
                "instruction": "REVOKED-COMPANY-PACK",
                "recipient": "Synthetic recipient",
            },
            format="json",
        )
        self.assertEqual(revoked_pack.status_code, 404, revoked_pack.content)

    def test_employee_issue_matches_holdings_and_retry_cannot_issue_twice(self):
        self.sign_in(self.owner)
        award = self.award_payload()
        endpoint = "/api/v1/tokens/register-awards/"
        recorded = self.client.post(endpoint, award, format="json")
        self.assertEqual(recorded.status_code, 201, recorded.content)
        replayed = self.client.post(endpoint, award, format="json")
        self.assertEqual(replayed.status_code, 200, replayed.content)
        self.assertEqual(replayed.json()["uuid"], recorded.json()["uuid"])
        changed = self.client.post(endpoint, {**award, "shares": "31"}, format="json")
        self.assertEqual(changed.status_code, 409, changed.content)
        vesting = self.vesting_payload(award["operation_id"])
        vesting_endpoint = "/api/v1/tokens/register-award-vestings/"
        vested = self.client.post(vesting_endpoint, vesting, format="json")
        self.assertEqual(vested.status_code, 201, vested.content)
        self.assertEqual(self.client.post(vesting_endpoint, vesting, format="json").status_code, 200)
        entitlement = self.client.get(f"{endpoint}{award['operation_id']}/").json()
        self.assertEqual(
            (entitlement["vestedShares"], entitlement["issuedShares"], entitlement["availableShares"]),
            ("25", "0", "25"),
        )
        with use_operator():
            self.assertFalse(RegisterPosition.objects.filter(member_id=award["member"]).exists())
            self.assertEqual(int(self.token.stored_register.issued_supply), 100)
        prepared = self.client.post("/api/v1/tokens/register-grants/", self.linked_grant_payload(award), format="json")
        self.assertEqual(prepared.status_code, 201, prepared.content)
        identifier = prepared.json()["uuid"]
        endpoint = "/api/v1/tokens/register-grants/"
        self.decision(endpoint, identifier, "approve")
        first, payload = self.decision(endpoint, identifier, "apply")
        repeated = self.client.post(f"{endpoint}{identifier}/decide/", payload, format="json")
        self.assertEqual(repeated.status_code, 200, repeated.content)
        self.assertEqual(repeated.json()["registerEntry"], first.json()["registerEntry"])
        with use_operator():
            proposal = RegisterGrant.objects.get(pk=identifier)
            register = proposal.register_entry.register
            positions = RegisterPosition.objects.filter(register=register)
            self.assertEqual(int(register.issued_supply), sum(int(position.shares) for position in positions))
            self.assertEqual(int(register.issued_supply), 125)
            self.assertEqual(positions.get(member_id=proposal.member).shares, 25)
            self.assertEqual(register.entries.filter(kind="issue").count(), 1)
            self.assertEqual(RegisterAward.objects.filter(pk=award["operation_id"]).count(), 1)
            self.assertEqual(RegisterAwardVesting.objects.filter(award_id=award["operation_id"]).count(), 1)
        entitlement = self.client.get(f"/api/v1/tokens/register-awards/{award['operation_id']}/").json()
        self.assertEqual(
            (entitlement["vestedShares"], entitlement["issuedShares"], entitlement["availableShares"]),
            ("25", "25", "0"),
        )
