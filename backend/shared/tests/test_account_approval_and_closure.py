from datetime import timedelta
from unittest.mock import patch

from django.contrib.admin.models import CHANGE, LogEntry
from django.contrib.contenttypes.models import ContentType
from django.db import DatabaseError
from django.test import Client, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.test import APIClient, APITransactionTestCase

from companies.models import Company, CompanyDisposal
from companies.services.company_deletion import delete_closed_account_company
from shared.db import use_operator
from shared.tests.core_fixtures import PASSWORD, CoreFixtures, person
from tokens.models import MemberAssociation, RegisterEntry, RegisterMember
from users.models import UserAccount
from users.models.user_account import AccountStatus
from users.services.closure import erase_unconnected_account, send_closure_notice
from users.services.company_approval import NOT_APPROVED

ACCOUNTS = reverse("admin:users_useraccount_changelist")
DRAFT = {
    "name": "Synthetic Stranger Pty Ltd",
    "acn": "987654320",
    "companyType": "pty",
    "primaryContact": {"firstName": "Ada", "lastName": "Example"},
}


class AccountApprovalAndClosureTest(CoreFixtures, APITransactionTestCase):
    def setUp(self):
        super().setUp()
        self.staff, _ = person("closure-superuser")
        with use_operator():
            self.staff.is_staff = self.staff.is_superuser = True
            self.staff.save(update_fields=["is_staff", "is_superuser"])
        self.admin = Client()
        with use_operator():
            self.admin.force_login(self.staff)
        self.enterContext(override_settings(DASHBOARD_BASE_URL="https://dashboard.example.test"))
        self.email = self.enterContext(
            patch("users.services.closure.sendgrid_client.send_email", return_value={"success": True})
        )

    def account(self, user):
        with use_operator():
            return UserAccount.objects.select_related("user_profile__user").get(user_profile__user=user)

    def act(self, action, user, **extra):
        payload = {"action": action, "_selected_action": str(self.account(user).pk), **extra}
        return self.admin.post(ACCOUNTS, payload, follow=True)

    def notice_given(self, user, days=14, minutes=1):
        with use_operator():
            UserAccount.objects.filter(user_profile__user=user).update(
                closure_notice_sent_at=timezone.now() - timedelta(days=days, minutes=minutes)
            )

    def assert_database_refuses(self, actor):
        with use_operator(), self.assertRaisesMessage(DatabaseError, "requires its current administrator"):
            delete_closed_account_company(
                staff=actor, owner=self.owner, company_id=self.company.pk, recheck=lambda: None
            )
        self.assert_company_kept(self.company)

    def assert_company_kept(self, company):
        with use_operator():
            self.assertTrue(Company.objects.filter(pk=company.pk).exists())

    @override_settings(COMPANY_APPROVAL_REQUIRED=True)
    def test_only_an_approved_account_registers_a_company(self):
        stranger, profile = person("stranger")
        with use_operator():
            profile.is_signup_completed = False
            profile.save(update_fields=["is_signup_completed"])
        client = APIClient()
        client.force_authenticate(stranger)
        path = f"/api/user-accounts/{self.account(stranger).pk}/"
        self.assertIs(client.get("/api/user-accounts/").json()["canRegisterCompany"], False)
        self.assertEqual(client.patch(path, {"role": "company"}, format="json").json(), {"role": [NOT_APPROVED]})
        refused = client.post("/api/v1/companies/", DRAFT, format="json")
        self.assertEqual(refused.status_code, 403, refused.content)
        with use_operator():
            self.assertFalse(Company.objects.filter(owner=stranger).exists())

        self.assertContains(self.act("approve", stranger), "1 account(s) approved.")
        self.assertIs(client.get("/api/user-accounts/").json()["canRegisterCompany"], True)
        self.assertEqual(client.patch(path, {"role": "company"}, format="json").status_code, 200)
        saved = client.post("/api/v1/companies/", DRAFT, format="json")
        self.assertEqual(saved.status_code, 201, saved.content)
        with use_operator():
            UserAccount.objects.filter(user_profile__user=stranger).update(account_status=AccountStatus.PENDING)
        self.assertIs(client.get("/api/user-accounts/").json()["canRegisterCompany"], True)
        self.assertEqual(
            client.post("/api/v1/companies/", {**DRAFT, "acn": "004085616"}, format="json").status_code, 403
        )

    def test_registration_stays_open_without_the_setting(self):
        stranger, _ = person("stranger")
        client = APIClient()
        client.force_authenticate(stranger)
        self.assertIs(client.get("/api/user-accounts/").json()["canRegisterCompany"], True)
        self.assertEqual(client.post("/api/v1/companies/", DRAFT, format="json").status_code, 201)

    def test_erasure_waits_for_the_notice_and_removes_the_account_with_its_company(self):
        self.assertTrue([path for path in self.root.rglob("*") if path.is_file()])
        preferences = self.profile.preferences
        with use_operator():
            LogEntry.objects.create(
                user=self.staff,
                content_type=ContentType.objects.get_for_model(preferences),
                object_id=str(preferences.pk),
                object_repr=str(preferences),
                action_flag=CHANGE,
            )
            for record, label in (
                (self.owner, "former-address@example.test"),
                (self.foreign, f"o'{self.owner.email}"),
            ):
                LogEntry.objects.create(
                    user=self.staff,
                    content_type=ContentType.objects.get_for_model(record),
                    object_id=str(record.pk),
                    object_repr=label,
                    action_flag=CHANGE,
                )
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "Email the closure notice first.")
        self.assertContains(self.act("email_closure_notice", self.owner), "Closure notice sent to")
        sent = self.email.call_args.kwargs
        self.assertEqual(sent["to_email"], self.owner.email)
        for body in (sent["text_content"], sent["html_content"]):
            self.assertIn("https://dashboard.example.test/signin", body)
            self.assertIn(f"{timezone.now() + timedelta(days=14):%B %Y}", body)
        self.notice_given(self.owner, days=13)
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "The notice gives this person until")
        self.assert_database_refuses(self.staff)
        self.notice_given(self.owner)
        with use_operator():
            UserAccount.objects.filter(user_profile__user=self.owner).update(account_status=AccountStatus.ACTIVE)
        self.assert_database_refuses(self.staff)
        with use_operator():
            UserAccount.objects.filter(user_profile__user=self.owner).update(account_status=AccountStatus.PENDING)
        self.assertContains(self.act("withdraw_notice", self.owner), "Closure notice withdrawn")
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "Email the closure notice first.")

        self.notice_given(self.owner)
        page = self.act("erase", self.owner)
        self.assertContains(page, self.company.name)
        self.assertContains(page, "Erase permanently")
        self.assert_company_kept(self.company)
        email = self.owner.email
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "with 1 company record(s) deleted")
        with use_operator():
            self.owner.refresh_from_db()
            self.profile.refresh_from_db()
            self.assertFalse(self.owner.is_active)
            self.assertTrue(self.owner.email.endswith("@deleted.invalid"))
            self.assertEqual((self.profile.full_name, self.profile.residential_address), ("Deleted User", None))
            self.assertFalse(Company.objects.filter(pk=self.company.pk).exists())
            self.assertFalse(RegisterMember.objects.filter(company_id=self.company.pk).exists())
            self.assertFalse(RegisterEntry.objects.exists())
            receipt = CompanyDisposal.objects.get(company_id=self.company.pk)
            self.assertEqual((receipt.actor_id, receipt.appointment_id, receipt.manifest), (self.staff.pk, None, {}))
            labels = set(LogEntry.objects.values_list("object_repr", flat=True))
            self.assertEqual({label for label in labels if "@" in label}, {f"o'{email}"})
            self.assertIn("Erased account", labels)
            self.assertTrue(self.foreign.__class__.objects.get(pk=self.foreign.pk).is_active)
        self.assert_company_kept(self.foreign_company)
        self.assertEqual([path for path in self.root.rglob("*") if path.is_file()], [])
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "already erased")
        self.assertContains(self.act("withdraw_notice", self.owner), "already erased")

    def test_erasure_refuses_approved_staff_shared_and_unauthorised_cases(self):
        self.notice_given(self.owner)
        administrator = self.appoint_admin()
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "Someone else also administers")
        self.assert_company_kept(self.company)
        self.notice_given(administrator.appointee)
        both = [str(self.account(user).pk) for user in (self.owner, administrator.appointee)]
        self.assertContains(self.act("erase", self.owner, _selected_action=both), "Choose one account at a time.")
        page = self.act("erase", administrator.appointee)
        self.assertContains(page, f"access to {self.company.name}")
        self.act("erase", administrator.appointee, confirm="yes")
        self.assert_company_kept(self.company)
        with use_operator():
            with self.assertRaises(PermissionDenied):
                erase_unconnected_account(staff=self.foreign, account_id=self.account(self.owner).pk)
            with self.assertRaises(PermissionDenied):
                delete_closed_account_company(
                    staff=self.foreign, owner=self.owner, company_id=self.company.pk, recheck=lambda: None
                )
            with self.assertRaises(ValidationError):
                send_closure_notice(self.account(self.staff))
            self.owner.is_active = False
            self.owner.save(update_fields=["is_active"])
        self.assertContains(self.act("email_closure_notice", self.owner), "This account is blocked")
        self.act("approve", self.owner)
        self.assertIsNone(self.account(self.owner).closure_notice_sent_at)
        self.assertContains(self.act("erase", self.owner, confirm="yes"), "This account is approved")
        with use_operator():
            UserAccount.objects.filter(user_profile__user=self.owner).update(account_status=AccountStatus.PENDING)
        self.notice_given(self.owner)
        self.act("erase", self.owner, confirm="yes")
        with use_operator():
            self.assertFalse(Company.objects.filter(pk=self.company.pk).exists())

    def test_an_approval_during_the_erase_keeps_the_company(self):
        self.notice_given(self.owner)

        def approved_meanwhile(**options):
            UserAccount.objects.filter(user_profile__user=self.owner).update(account_status=AccountStatus.ACTIVE)
            return delete_closed_account_company(**options)

        with patch("users.services.closure.delete_closed_account_company", side_effect=approved_meanwhile):
            self.assertContains(self.act("erase", self.owner, confirm="yes"), "This account is approved")
        self.assert_company_kept(self.company)
        with use_operator():
            self.owner.refresh_from_db()
            self.assertTrue(self.owner.is_active)

    def test_changing_the_email_clears_the_notice(self):
        restarting, profile = person("restarting")
        with use_operator():
            profile.is_signup_completed = False
            profile.save(update_fields=["is_signup_completed"])
        self.notice_given(restarting)
        client = APIClient()
        client.force_authenticate(restarting)
        with patch("authentication.views.user.EmailCodeService.send"):
            restarted = client.post(
                "/api/restart-signup/",
                {"email": "restarted@example.test", "currentPassword": PASSWORD},
                format="json",
            )
        self.assertEqual(restarted.status_code, 200, restarted.content)
        self.assertIsNone(self.account(restarting).closure_notice_sent_at)

        self.notice_given(self.owner)
        edited = self.admin.post(
            reverse("admin:authentication_customuser_change", args=[self.owner.pk]),
            {
                "email": "corrected@example.test",
                "is_active": "on",
                "date_joined_0": "2026-01-01",
                "date_joined_1": "00:00:00",
            },
        )
        self.assertEqual(edited.status_code, 302, edited.content)
        self.assertEqual(self.account(self.owner).user_profile.user.email, "corrected@example.test")
        self.assertIsNone(self.account(self.owner).closure_notice_sent_at)

    def test_a_change_while_the_notice_is_sent_records_no_notice(self):
        def moves(**message):
            type(self.owner).objects.filter(pk=self.owner.pk).update(email="moved@example.test")
            return {"success": True}

        self.email.side_effect = moves
        self.assertContains(self.act("email_closure_notice", self.owner), "no notice was recorded")
        self.assertIsNone(self.account(self.owner).closure_notice_sent_at)

    def test_a_failed_email_records_no_notice(self):
        self.email.return_value = {"success": False, "error": "synthetic"}
        self.assertContains(self.act("email_closure_notice", self.owner), "could not be sent")
        self.assertIsNone(self.account(self.owner).closure_notice_sent_at)

    def test_a_linked_shareholder_keeps_the_company_record(self):
        _, code = self.invite(self.invitation_payload())
        client = APIClient()
        client.force_authenticate(self.foreign)
        accepted = client.post(
            "/api/v1/tokens/member-invitations/accept/",
            {"code": code, "user_account": str(self.account(self.foreign).pk), "confirmation": True},
            format="json",
        )
        self.assertEqual(accepted.status_code, 200, accepted.content)
        self.notice_given(self.foreign)
        self.assertContains(self.act("erase", self.foreign), f"access to {self.company.name}")
        self.act("erase", self.foreign, confirm="yes")
        self.assert_company_kept(self.company)
        with use_operator():
            self.assertFalse(Company.objects.filter(pk=self.foreign_company.pk).exists())
            self.assertTrue(MemberAssociation.objects.filter(company=self.company).exists())
