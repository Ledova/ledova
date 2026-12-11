from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.tokens import default_token_generator
from django.contrib.sessions.models import Session
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient, APITransactionTestCase
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
from rest_framework_simplejwt.tokens import AccessToken

from authentication.managers.user import EmailLookupState
from authentication.services.email_codes import EmailCodeService
from authentication.services.sessions import SessionService
from authentication.services.terms import TERMS_STATEMENT, TERMS_VERSION
from authentication.services.tokens import TokenService
from companies.models import Company
from shared.db import reset_principal, use_operator
from shared.tasks.job_retention import remove_old_jobs
from shared.tests.core_fixtures import PASSWORD, CoreFixtures, person
from tokens.models import (
    MemberAssociation,
    MemberInvitation,
    RegisterEntry,
    RegisterExport,
    RegisterGrantDecision,
    RegisterMemberParticulars,
    RegisterParticularsChange,
    RegisterPosition,
)
from users.models import (
    DeviceToken,
    FinancialProfile,
    Notification,
    UserPreferences,
    UserProfile,
)
from users.services.lifecycle import delete_account
from users.services.notifications import NotificationService


class AccountDeletionTest(CoreFixtures, APITransactionTestCase):
    def test_account_erasure_preserves_company_records_and_refuses_stale_writers(self):
        subject, profile = person("deletion-member")
        with use_operator():
            profile.full_name = "Synthetic Member"
            profile.residential_address = "1 Example Street, Sydney NSW 2000"
            profile.save()
            subject.email_verification_token = "synthetic-unused-verification-code"
            subject.email_verification_sent_at = timezone.now()
            subject.email_verification_attempts = 2
            subject.save()
            financial = FinancialProfile.objects.create(user_profile=profile, occupation="Synthetic engineer")
            FinancialProfile.objects.create(user_profile=self.foreign_profile, occupation="Unrelated account")
            DeviceToken.objects.create(user=subject, push_token="ExponentPushToken[deletion]", device_type="ios")
            foreign_device = DeviceToken.objects.create(
                user=self.foreign, push_token="ExponentPushToken[untouched]", device_type="ios"
            )
            Notification.objects.create(user=subject, title="Private account notice", body="Synthetic inbox data")
            foreign_notice = Notification.objects.create(user=self.foreign, title="Unrelated", body="Keep")
            access, refresh = TokenService.issue(subject)
            foreign_access, _ = TokenService.issue(self.foreign)
            reset = {
                "uid": urlsafe_base64_encode(force_bytes(subject.pk)),
                "token": default_token_generator.make_token(subject),
            }

        grant = self.prepare_grant(
            member=str(self.member.pk),
            new_member=False,
            name=profile.full_name,
            residential_address=profile.residential_address,
        )
        self.decision("/api/v1/tokens/register-grants/", grant, "approve")
        recorded, _ = self.decision("/api/v1/tokens/register-grants/", grant, "apply")
        entry = recorded.json()["registerEntry"]
        with use_operator():
            sequence = RegisterEntry.objects.get(pk=entry).sequence
        certificate_path = f"/api/v1/tokens/{self.token.pk}/register/certificate/"
        preview = self.client.get(certificate_path, {"sequence": sequence})
        self.assertEqual(preview.status_code, 200, preview.content)
        certificate = self.client.post(
            certificate_path,
            {
                "sequence": sequence,
                "appointment": str(self.appointment.pk),
                "source_digest": preview.json()["sourceDigest"],
            },
            format="json",
        )
        self.assertEqual(certificate.status_code, 200, certificate.content)
        invitation = self.client.post(
            "/api/v1/tokens/member-invitations/",
            self.invitation_payload(intended_email=subject.email),
            format="json",
        )
        self.assertEqual(invitation.status_code, 201, invitation.content)
        member_client = APIClient()
        member_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        accepted = member_client.post(
            "/api/v1/tokens/member-invitations/accept/",
            {
                "code": invitation.json()["code"],
                "user_account": str(profile.user_account.pk),
                "confirmation": True,
            },
            format="json",
        )
        self.assertEqual(accepted.status_code, 200, accepted.content)
        member_path = f"/api/v1/tokens/member-records/{accepted.json()['uuid']}/"
        self.assertEqual(member_client.get(member_path).status_code, 200)
        accepted_terms = member_client.patch(
            f"/api/user-profiles/{profile.pk}/",
            {"terms_version": TERMS_VERSION, "terms_and_conditions": True, "is_signup_completed": True},
            format="json",
        )
        self.assertEqual(accepted_terms.status_code, 200, accepted_terms.content)
        self.assertEqual(
            set(accepted_terms.json()),
            {
                "uuid",
                "fullName",
                "email",
                "isActive",
                "isStaff",
                "dateJoined",
                "lastLogin",
                "residentialAddress",
                "termsAndConditions",
                "termsAcceptance",
                "isSignupCompleted",
            },
        )
        self.assertEqual(accepted_terms.json()["fullName"], profile.full_name)
        self.assertEqual(accepted_terms.json()["residentialAddress"], profile.residential_address)
        foreign_client = APIClient()
        foreign_client.force_authenticate(self.foreign)
        foreign_terms = foreign_client.patch(
            f"/api/user-profiles/{self.foreign_profile.pk}/",
            {"terms_version": TERMS_VERSION, "terms_and_conditions": True, "is_signup_completed": True},
            format="json",
        )
        self.assertEqual(foreign_terms.status_code, 200, foreign_terms.content)
        with use_operator():
            financial_before = list(FinancialProfile.objects.order_by("pk").values())
        retained_financial = member_client.get("/api/financial-profiles/")
        self.assertEqual(retained_financial.status_code, 200, retained_financial.content)
        self.assertEqual([row["uuid"] for row in retained_financial.json()["results"]], [str(financial.pk)])
        self.assertEqual(retained_financial.json()["results"][0]["occupation"], "Synthetic engineer")
        refused_financial = member_client.post("/api/financial-profiles/", {"occupation": "New"}, format="json")
        self.assertEqual(refused_financial.status_code, 405, refused_financial.content)
        refused_financial = member_client.patch(
            f"/api/financial-profiles/{financial.pk}/", {"occupation": "Changed"}, format="json"
        )
        self.assertEqual(refused_financial.status_code, 404, refused_financial.content)
        with use_operator():
            self.assertEqual(list(FinancialProfile.objects.order_by("pk").values()), financial_before)
        exported = member_client.get("/api/user-profiles/export-data.json")
        self.assertEqual((exported.status_code, exported["Cache-Control"]), (200, "private, no-store"))
        self.assertEqual(exported.json()["user"]["email"], subject.email)
        self.assertEqual(set(exported.json()["profile"]), {"fullName", "residentialAddress", "createdAt"})
        self.assertEqual(exported.json()["profile"]["fullName"], profile.full_name)
        self.assertEqual(exported.json()["profile"]["residentialAddress"], profile.residential_address)
        self.assertEqual(exported.json()["financialProfile"]["occupation"], "Synthetic engineer")
        self.assertEqual(len(exported.json()["termsAcceptances"]), 1)
        self.assertEqual(exported.json()["termsAcceptances"][0]["version"], TERMS_VERSION)
        self.assertEqual(exported.json()["termsAcceptances"][0]["statement"], TERMS_STATEMENT)
        self.assertTrue(exported.json()["termsAcceptances"][0]["createdAt"])
        retained_models = (
            Company,
            MemberInvitation,
            MemberAssociation,
            RegisterMemberParticulars,
            RegisterPosition,
            RegisterEntry,
            RegisterParticularsChange,
            RegisterGrantDecision,
            RegisterExport,
        )
        with use_operator():
            before = {model: list(model.objects.order_by("pk").values()) for model in retained_models}
            foreign_financial = list(FinancialProfile.objects.filter(user_profile=self.foreign_profile).values())
            foreign_preferences = list(UserPreferences.objects.filter(user_profile=self.foreign_profile).values())
        files = {path: path.read_bytes() for path in self.root.rglob("*") if path.is_file()}

        missing = member_client.post("/api/user-profiles/delete-account/", {}, format="json")
        self.assertEqual(missing.status_code, 400, missing.content)
        self.assertIn("currentPassword", missing.json())
        wrong = member_client.post(
            "/api/user-profiles/delete-account/", {"currentPassword": "incorrect"}, format="json"
        )
        self.assertEqual(wrong.status_code, 400, wrong.content)
        self.assertEqual(wrong.json(), {"currentPassword": ["Current password is incorrect."]})
        with use_operator():
            stale_access, _ = TokenService.issue(subject)
            TokenService.revoke_jti(AccessToken(stale_access)["rjti"])
        stale_closure = APIClient()
        stale_closure.force_authenticate(user=subject, token=AccessToken(stale_access))
        refused_closure = stale_closure.post(
            "/api/user-profiles/delete-account/", {"currentPassword": PASSWORD}, format="json"
        )
        self.assertEqual(refused_closure.status_code, 401, refused_closure.content)
        current_password = " Changed-Closure-Password-837! "
        with use_operator():
            get_user_model().objects.filter(pk=subject.pk).update(password=make_password(current_password))
            with self.assertRaises(ValidationError):
                delete_account(subject, current_password=PASSWORD, session_jti=AccessToken(access)["rjti"])
            subject.refresh_from_db()
            self.assertTrue(subject.is_active)
            self.assertTrue(TokenService.is_session_live(AccessToken(access)["rjti"]))
            self.assertEqual(list(DeviceToken.objects.filter(user=subject).values_list("is_active", flat=True)), [True])
        closed = member_client.post(
            "/api/user-profiles/delete-account/", {"currentPassword": current_password}, format="json"
        )
        self.assertEqual(closed.status_code, 200, closed.content)
        self.assertEqual(member_client.get("/api/auth/verify/").json(), {"valid": False})
        self.assertEqual(member_client.get(member_path).status_code, 401)
        self.assertEqual(
            member_client.post("/api/token/refresh/", {"refresh": refresh}, format="json").status_code, 401
        )
        self.assertEqual(
            APIClient()
            .post("/api/password-reset/confirm/", {**reset, "newPassword": PASSWORD}, format="json")
            .status_code,
            400,
        )

        stale = APIClient()
        stale.force_authenticate(subject)
        for path, fields, expected_status in (
            ("/api/financial-profiles/", {"occupation": "Recreated"}, 405),
            (
                "/api/device-tokens/register/",
                {"push_token": "ExponentPushToken[recreated]", "device_type": "ios"},
                404,
            ),
        ):
            with self.subTest(path=path):
                refused = stale.post(path, fields, format="json")
                self.assertEqual(refused.status_code, expected_status, refused.content)
        for path, fields in (
            (f"/api/financial-profiles/{financial.pk}/", {"occupation": "Restored"}),
            (f"/api/user-profiles/{profile.pk}/", {"full_name": "Restored"}),
        ):
            with self.subTest(path=path):
                refused = stale.patch(path, fields, format="json")
                self.assertEqual(refused.status_code, 404, refused.content)

        with use_operator():
            with patch("authentication.services.email_codes.sendgrid_client.send_email") as delivery:
                self.assertFalse(EmailCodeService.send(subject))
                delivery.assert_not_called()
            subject.userprofile.is_signup_completed = False
            with (
                patch(
                    "authentication.services.sessions.resolve_signup_email",
                    return_value=(
                        subject.email,
                        SimpleNamespace(state=EmailLookupState.UNIQUE, user=subject),
                    ),
                ),
                self.assertRaises(ValidationError),
            ):
                SessionService.signup(subject.email, PASSWORD, PASSWORD)
            skipped = NotificationService().notify_user(subject, "Late notice", "Must not recreate inbox data")
            self.assertEqual(skipped["status"], "skipped")
            subject.refresh_from_db()
            profile.refresh_from_db()
            self.assertFalse(subject.is_active)
            self.assertFalse(subject.is_email_verified)
            self.assertFalse(subject.has_usable_password())
            self.assertTrue(subject.email.endswith("@deleted.invalid"))
            self.assertIsNone(subject.email_verification_token)
            self.assertIsNone(subject.email_verification_sent_at)
            self.assertEqual(subject.email_verification_attempts, 0)
            self.assertFalse(default_token_generator.check_token(subject, reset["token"]))
            self.assertFalse(TokenService.is_session_live(AccessToken(access)["rjti"]))
            self.assertTrue(TokenService.is_session_live(AccessToken(foreign_access)["rjti"]))
            self.assertEqual(profile.full_name, "Deleted User")
            self.assertIsNone(profile.residential_address)
            self.assertFalse(FinancialProfile.objects.filter(user_profile=profile).exists())
            self.assertFalse(UserPreferences.objects.filter(user_profile=profile).exists())
            self.assertFalse(DeviceToken.objects.filter(user=subject).exists())
            self.assertFalse(Notification.objects.filter(user=subject).exists())
            self.assertTrue(DeviceToken.objects.filter(pk=foreign_device.pk).exists())
            self.assertTrue(Notification.objects.filter(pk=foreign_notice.pk).exists())
            self.assertEqual(
                list(FinancialProfile.objects.filter(user_profile=self.foreign_profile).values()),
                foreign_financial,
            )
            self.assertEqual(
                list(UserPreferences.objects.filter(user_profile=self.foreign_profile).values()),
                foreign_preferences,
            )
            for model, rows in before.items():
                self.assertEqual(list(model.objects.order_by("pk").values()), rows, model.__name__)
        self.assertEqual({path: path.read_bytes() for path in self.root.rglob("*") if path.is_file()}, files)

        with use_operator():
            administrator_access, _ = TokenService.issue(self.owner)
        administrator = APIClient()
        administrator.credentials(HTTP_AUTHORIZATION=f"Bearer {administrator_access}")
        closed_administrator = administrator.post(
            "/api/user-profiles/delete-account/", {"currentPassword": PASSWORD}, format="json"
        )
        self.assertEqual(closed_administrator.status_code, 200, closed_administrator.content)
        with use_operator():
            self.owner.refresh_from_db()
            self.assertFalse(self.owner.is_active)
            self.assertTrue(Company.objects.filter(pk=self.company.pk).exists())
            self.assertTrue(self.appointment.__class__.objects.filter(pk=self.appointment.pk).exists())

    def test_maintenance_purges_abandoned_signups_and_expired_access(self):
        subject, _ = person("closed-account")
        abandoned, abandoned_profile = person("abandoned-signup")
        old = timezone.now() - timedelta(days=31)
        with use_operator():
            reset_principal()
            for user, candidate in ((abandoned, abandoned_profile), (self.owner, self.profile)):
                get_user_model().objects.filter(pk=user.pk).update(date_joined=old, last_login=old)
                UserProfile.objects.filter(pk=candidate.pk).update(is_signup_completed=False, updated_at=old)
            expired = OutstandingToken.objects.create(
                user=subject, jti="expired-erasure-session", token="expired", expires_at=old
            )
            Session.objects.create(session_key="expired-erasure-session", session_data="expired", expire_date=old)
            get_user_model().objects.filter(pk=self.foreign.pk).update(
                email_verification_token="expired-code",
                email_verification_sent_at=old,
                email_verification_attempts=2,
            )
            get_user_model().objects.filter(pk=self.owner.pk).update(
                email_verification_token="fresh-code", email_verification_sent_at=timezone.now()
            )
            closure_access, _ = TokenService.issue(subject)
            delete_account(subject, current_password=PASSWORD, session_jti=AccessToken(closure_access)["rjti"])
            inactive = get_user_model().objects.bulk_create(
                [
                    get_user_model()(
                        email=f"inactive-signup-{number}@example.test",
                        password="!disabled",
                        is_active=False,
                        date_joined=old,
                    )
                    for number in range(100)
                ]
            )
            UserProfile.objects.bulk_create([UserProfile(user=user) for user in inactive])
            UserProfile.objects.filter(user__in=inactive).update(created_at=old, updated_at=old)
            with patch("shared.tasks.job_retention.app.job_manager.delete_old_jobs", new=AsyncMock()):
                self.assertEqual(remove_old_jobs()["abandoned_signups"], 1)
            self.assertFalse(OutstandingToken.objects.filter(pk=expired.pk).exists())
            self.assertFalse(Session.objects.filter(session_key="expired-erasure-session").exists())
            abandoned.refresh_from_db()
            self.owner.refresh_from_db()
            self.foreign.refresh_from_db()
            self.assertFalse(abandoned.is_active)
            self.assertTrue(abandoned.email.endswith("@deleted.invalid"))
            self.assertTrue(self.owner.is_active)
            self.assertEqual(self.owner.email_verification_token, "fresh-code")
            self.assertIsNone(self.foreign.email_verification_token)
            self.assertTrue(Company.objects.filter(pk=self.company.pk, owner=self.owner).exists())
