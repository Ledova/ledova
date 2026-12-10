from django.contrib.auth.models import Group, Permission
from django.core.cache import cache
from django.test import Client, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient, APITransactionTestCase

from authentication.models.user import CustomUser
from authentication.services.tokens import TokenService
from shared.db import use_operator
from shared.tests.core_fixtures import PASSWORD, STORAGES, company_for, person
from tokens.models import ShareToken
from tokens.services.creation import create_share_token

NEW_PASSWORD = "Synthetic-admin-password-456!"


@override_settings(STORAGES=STORAGES)
class AdminAuthorityTest(APITransactionTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)
        self.superuser, _ = person("admin-superuser")
        self.staff, _ = person("admin-staff")
        self.subject, _ = person("admin-subject")
        self.other, _ = person("admin-other")
        with use_operator():
            self.superuser.is_staff = True
            self.superuser.is_superuser = True
            self.superuser.save(update_fields=["is_staff", "is_superuser"])
            self.staff.is_staff = True
            self.staff.save(update_fields=["is_staff"])
            self.staff.user_permissions.set(
                Permission.objects.filter(
                    content_type__app_label="authentication", codename__in=["add_customuser", "change_customuser"]
                )
                | Permission.objects.filter(
                    content_type__app_label="tokens", codename__in=["add_sharetoken", "change_sharetoken"]
                )
            )
        self.staff_client = Client()
        self.superuser_client = Client()
        with use_operator():
            self.staff_client.force_login(self.staff)
            self.superuser_client.force_login(self.superuser)

    def user_payload(self, user, *, active=True):
        joined = timezone.localtime(user.date_joined)
        payload = {
            "email": user.email,
            "is_email_verified": "on",
            "date_joined_0": joined.strftime("%Y-%m-%d"),
            "date_joined_1": joined.strftime("%H:%M:%S"),
        }
        if active:
            payload["is_active"] = "on"
        return payload

    def test_staff_admin_cannot_write_register_classes_or_escalate_account_authority(self):
        company, _ = company_for(self.subject, "Synthetic Admin Pty Ltd", "969696960")
        token = create_share_token(
            actor=self.subject,
            company_id=company.pk,
            data={"name": "Synthetic ordinary", "symbol": "ORD", "is_transferable": False},
        )
        class_change = reverse("admin:tokens_sharetoken_change", args=[token.pk])
        class_add = reverse("admin:tokens_sharetoken_add")
        self.assertEqual(self.staff_client.get(class_change).status_code, 200)
        self.assertEqual(self.staff_client.post(class_change, {"is_transferable": "on"}).status_code, 403)
        self.assertEqual(self.staff_client.get(class_add).status_code, 403)
        self.assertEqual(
            self.staff_client.post(
                class_add, {"company": str(company.pk), "name": "Forged", "symbol": "BAD"}
            ).status_code,
            403,
        )
        self.assertEqual(self.superuser_client.post(class_change, {"name": "Forged"}).status_code, 403)
        self.assertEqual(self.superuser_client.post(class_add, {"company": str(company.pk)}).status_code, 403)
        with use_operator():
            token.refresh_from_db()
            self.assertEqual((token.name, token.is_transferable), ("Synthetic ordinary", False))
            self.assertEqual(ShareToken.objects.filter(company=company).count(), 1)
            view_permission = Permission.objects.get(
                content_type__app_label="authentication", codename="view_customuser"
            )
            change_permission = Permission.objects.get(
                content_type__app_label="authentication", codename="change_customuser"
            )
            existing_group = Group.objects.create(name="Synthetic existing")
            escalation_group = Group.objects.create(name="Synthetic escalation")
            escalation_group.permissions.add(change_permission)
            self.subject.groups.add(existing_group)
            self.subject.user_permissions.add(view_permission)
            password_hash = self.subject.password

        user_change = reverse("admin:authentication_customuser_change", args=[self.subject.pk])
        displayed = self.staff_client.get(user_change)
        self.assertEqual(displayed.status_code, 200)
        self.assertNotContains(displayed, password_hash)
        forged = self.staff_client.post(
            user_change,
            {
                **self.user_payload(self.subject),
                "is_superuser": "on",
                "is_staff": "on",
                "groups": [escalation_group.pk],
                "user_permissions": [change_permission.pk],
                "password": "forged-password-hash",
            },
        )
        self.assertEqual(forged.status_code, 302, forged.content)
        password_path = reverse("admin:auth_user_password_change", args=[self.subject.pk])
        self.assertEqual(self.staff_client.get(password_path).status_code, 403)
        self.assertEqual(
            self.staff_client.post(password_path, {"password1": NEW_PASSWORD, "password2": NEW_PASSWORD}).status_code,
            403,
        )
        user_add = reverse("admin:authentication_customuser_add")
        self.assertEqual(self.staff_client.get(user_add).status_code, 403)
        self.assertEqual(
            self.staff_client.post(
                user_add,
                {"email": "forged-admin@example.test", "password1": NEW_PASSWORD, "password2": NEW_PASSWORD},
            ).status_code,
            403,
        )
        with use_operator():
            self.subject.refresh_from_db()
            self.assertEqual(
                (self.subject.password, self.subject.is_staff, self.subject.is_superuser), (password_hash, False, False)
            )
            self.assertEqual(list(self.subject.groups.values_list("pk", flat=True)), [existing_group.pk])
            self.assertEqual(list(self.subject.user_permissions.values_list("pk", flat=True)), [view_permission.pk])
            self.assertFalse(CustomUser.objects.filter(email="forged-admin@example.test").exists())
        self.assertEqual(self.superuser_client.get("/admin/token_blacklist/outstandingtoken/").status_code, 404)
        self.assertEqual(self.superuser_client.get("/admin/token_blacklist/blacklistedtoken/").status_code, 404)

    def test_admin_password_change_and_deactivation_revoke_only_the_target_sessions(self):
        def session(user):
            with use_operator():
                access, refresh = TokenService.issue(user)
            client = APIClient()
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
            self.assertEqual(client.get("/api/user-profiles/").status_code, 200)
            return client, str(refresh)

        def revoked(client, refresh):
            self.assertIn(client.get("/api/user-profiles/").status_code, (401, 403))
            response = APIClient().post(
                "/api/token/refresh/", {"refresh": refresh}, format="json", HTTP_X_AUTH_TRANSPORT="bearer"
            )
            self.assertIn(response.status_code, (401, 403), response.content)

        old_client, old_refresh = session(self.subject)
        other_client, _ = session(self.other)
        changed = self.superuser_client.post(
            reverse("admin:auth_user_password_change", args=[self.subject.pk]),
            {"password1": NEW_PASSWORD, "password2": NEW_PASSWORD, "usable_password": "true"},
        )
        self.assertEqual(changed.status_code, 302, changed.content)
        revoked(old_client, old_refresh)
        with use_operator():
            self.subject.refresh_from_db()
            self.assertTrue(self.subject.check_password(NEW_PASSWORD))
        current_client, current_refresh = session(self.subject)
        user_change = reverse("admin:authentication_customuser_change", args=[self.subject.pk])
        deactivated = self.staff_client.post(user_change, self.user_payload(self.subject, active=False))
        self.assertEqual(deactivated.status_code, 302, deactivated.content)
        revoked(current_client, current_refresh)
        reactivated = self.staff_client.post(user_change, self.user_payload(self.subject))
        self.assertEqual(reactivated.status_code, 302, reactivated.content)
        with use_operator():
            self.subject.refresh_from_db()
            self.assertTrue(self.subject.is_active)
        revoked(current_client, current_refresh)
        self.assertEqual(other_client.get("/api/user-profiles/").status_code, 200)
        signed_in = APIClient().post(
            "/api/signin/", {"email": self.subject.email, "password": NEW_PASSWORD}, format="json"
        )
        self.assertEqual(signed_in.status_code, 200, signed_in.content)
        staff_api, staff_refresh = session(self.staff)
        self_password_path = reverse("admin:password_change")
        wrong_current = self.staff_client.post(
            self_password_path,
            {"old_password": "wrong-password", "new_password1": NEW_PASSWORD, "new_password2": NEW_PASSWORD},
        )
        self.assertEqual(wrong_current.status_code, 200)
        self.assertIn("old_password", wrong_current.context["form"].errors)
        self.assertEqual(staff_api.get("/api/user-profiles/").status_code, 200)
        self_changed = self.staff_client.post(
            self_password_path,
            {"old_password": PASSWORD, "new_password1": NEW_PASSWORD, "new_password2": NEW_PASSWORD},
        )
        self.assertEqual(self_changed.status_code, 302, self_changed.content)
        revoked(staff_api, staff_refresh)
        self.assertEqual(self.staff_client.get(reverse("admin:index")).status_code, 200)
        self.assertEqual(other_client.get("/api/user-profiles/").status_code, 200)
