from concurrent.futures import ThreadPoolExecutor
from threading import Event
from time import monotonic
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.db import connections
from rest_framework.test import APIClient, APITransactionTestCase
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken
from rest_framework_simplejwt.tokens import AccessToken

from authentication.services.tokens import TokenService
from shared.db import OPERATOR_ALIAS, configured, use_operator
from shared.tests.core_fixtures import person
from users.models import DeviceToken


class SignoutTest(APITransactionTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)
        self.owner, _ = person("signout-owner")
        self.other, _ = person("signout-other")

    def session(self, user):
        with use_operator():
            return TokenService.issue(user)

    def authenticated(self, access):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        return client

    def refresh(self, token):
        return APIClient().post(
            "/api/token/refresh/", {"refresh": token}, format="json", HTTP_X_AUTH_TRANSPORT="bearer"
        )

    def test_signout_revokes_only_its_authenticated_session_and_preserves_anonymous_logout(self):
        invalid_access, invalid_refresh = self.session(self.owner)
        mismatched_access, mismatched_refresh = self.session(self.owner)
        other_access, other_refresh = self.session(self.other)
        retained_access, retained_refresh = self.session(self.owner)

        invalid = self.authenticated(invalid_access).post("/api/signout/", {"refresh": "invalid"}, format="json")
        self.assertEqual(invalid.status_code, 200, invalid.content)
        self.assertEqual(invalid.cookies[settings.AUTH_COOKIE["access"]].value, "")
        self.assertEqual(invalid.cookies[settings.AUTH_COOKIE["refresh"]].value, "")
        self.assertFalse(self.authenticated(invalid_access).get("/api/auth/verify/").json()["valid"])
        self.assertEqual(self.refresh(invalid_refresh).status_code, 401)

        mismatched = self.authenticated(mismatched_access).post(
            "/api/signout/", {"refresh": other_refresh}, format="json"
        )
        self.assertEqual(mismatched.status_code, 200, mismatched.content)
        self.assertFalse(self.authenticated(mismatched_access).get("/api/auth/verify/").json()["valid"])
        self.assertEqual(self.refresh(mismatched_refresh).status_code, 401)
        self.assertTrue(self.authenticated(other_access).get("/api/auth/verify/").json()["valid"])
        self.assertTrue(self.authenticated(retained_access).get("/api/auth/verify/").json()["valid"])

        anonymous = APIClient(enforce_csrf_checks=True)
        anonymous.cookies[settings.AUTH_COOKIE["access"]] = "invalid"
        anonymous.cookies[settings.AUTH_COOKIE["refresh"]] = retained_refresh
        cleared = anonymous.post("/api/signout/", {"refresh": retained_refresh}, format="json")
        self.assertEqual(cleared.status_code, 200, cleared.content)
        self.assertEqual(cleared.cookies[settings.AUTH_COOKIE["refresh"]].value, "")
        self.assertTrue(self.authenticated(retained_access).get("/api/auth/verify/").json()["valid"])
        self.assertEqual(self.refresh(retained_refresh).status_code, 200)
        self.assertEqual(self.refresh(other_refresh).status_code, 200)

    def test_signout_everywhere_serializes_with_refresh_and_preserves_other_accounts(self):
        access, refresh = self.session(self.owner)
        second_access, second_refresh = self.session(self.owner)
        other_access, other_refresh = self.session(self.other)
        with use_operator():
            own_device = DeviceToken.objects.create(
                user=self.owner, push_token="ExponentPushToken[signout-owner]", device_type="ios"
            )
            other_device = DeviceToken.objects.create(
                user=self.other, push_token="ExponentPushToken[signout-other]", device_type="ios"
            )
        snapshot_ready, release_snapshot, refresh_attempted, refresh_finished = (Event() for _ in range(4))
        registration_attempted, registration_finished = Event(), Event()
        registration = {"pushToken": own_device.push_token, "deviceType": "ios"}
        original_bulk_create = BlacklistedToken.objects.bulk_create
        pids = {}

        def pause_snapshot(*args, **kwargs):
            snapshot_ready.set()
            if not release_snapshot.wait(5):
                raise AssertionError("Sign-out snapshot was not released")
            return original_bulk_create(*args, **kwargs)

        def signout():
            try:
                return self.authenticated(access).post("/api/signout-all/", {}, format="json")
            finally:
                connections.close_all()

        def observe_refresh(execute, sql, params, many, context):
            if '"authentication_customuser"' in sql and "FOR UPDATE" in sql:
                pids["refresh"] = context["connection"].connection.info.backend_pid
                refresh_attempted.set()
            return execute(sql, params, many, context)

        def rotate():
            try:
                with connections["default"].execute_wrapper(observe_refresh):
                    return self.refresh(refresh)
            finally:
                refresh_finished.set()
                connections.close_all()

        def observe_registration(execute, sql, params, many, context):
            if '"authentication_customuser"' in sql and "FOR NO KEY UPDATE" in sql:
                pids["registration"] = context["connection"].connection.info.backend_pid
                registration_attempted.set()
            return execute(sql, params, many, context)

        def register():
            try:
                stale = APIClient()
                stale.force_authenticate(user=self.owner, token=AccessToken(access))
                with connections[configured(OPERATOR_ALIAS)].execute_wrapper(observe_registration):
                    return stale.post("/api/device-tokens/register/", registration, format="json")
            finally:
                registration_finished.set()
                connections.close_all()

        with patch.object(BlacklistedToken.objects, "bulk_create", side_effect=pause_snapshot):
            with ThreadPoolExecutor(max_workers=3) as executor:
                signing_out = executor.submit(signout)
                try:
                    self.assertTrue(snapshot_ready.wait(5), "Sign-out did not reach its revocation snapshot")
                    single = self.authenticated(second_access).post("/api/signout/", {}, format="json")
                    self.assertEqual(single.status_code, 200, single.content)
                    rotating = executor.submit(rotate)
                    registering = executor.submit(register)
                    self.assertTrue(refresh_attempted.wait(5), "Refresh did not reach its account lock")
                    self.assertTrue(
                        registration_attempted.wait(5), "Device registration did not reach its account lock"
                    )
                    blocked = False
                    registration_blocked = False
                    deadline = monotonic() + 5
                    while not (refresh_finished.is_set() or registration_finished.is_set()) and monotonic() < deadline:
                        with connections["default"].cursor() as cursor:
                            cursor.execute("SELECT cardinality(pg_blocking_pids(%s)) > 0", [pids["refresh"]])
                            blocked = cursor.fetchone()[0]
                            cursor.execute("SELECT cardinality(pg_blocking_pids(%s)) > 0", [pids["registration"]])
                            registration_blocked = cursor.fetchone()[0]
                        if blocked and registration_blocked:
                            break
                        refresh_finished.wait(0.01)
                finally:
                    release_snapshot.set()
                signed_out = signing_out.result(timeout=5)
                rotated = rotating.result(timeout=5)
                registered = registering.result(timeout=5)

        self.assertEqual(signed_out.status_code, 200, signed_out.content)
        self.assertEqual(rotated.status_code, 401, rotated.content)
        self.assertTrue(blocked, "Refresh did not wait for global sign-out's account lock")
        self.assertTrue(registration_blocked, "Device registration did not wait for global sign-out's account lock")
        self.assertEqual(registered.status_code, 401, registered.content)
        self.assertFalse(self.authenticated(access).get("/api/auth/verify/").json()["valid"])
        self.assertFalse(self.authenticated(second_access).get("/api/auth/verify/").json()["valid"])
        self.assertEqual(self.refresh(second_refresh).status_code, 401)
        self.assertTrue(self.authenticated(other_access).get("/api/auth/verify/").json()["valid"])
        self.assertEqual(self.refresh(other_refresh).status_code, 200)

        with use_operator():
            own_device.refresh_from_db()
            other_device.refresh_from_db()
        self.assertFalse(own_device.is_active)
        self.assertTrue(other_device.is_active)
        fresh_access, _ = self.session(self.owner)
        restored = self.authenticated(fresh_access).post("/api/device-tokens/register/", registration, format="json")
        self.assertEqual(restored.status_code, 200, restored.content)
        with use_operator():
            own_device.refresh_from_db()
            other_device.refresh_from_db()
        self.assertTrue(own_device.is_active)
        self.assertTrue(other_device.is_active)
