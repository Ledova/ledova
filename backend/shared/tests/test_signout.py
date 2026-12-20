from django.conf import settings
from django.core.cache import cache
from rest_framework.test import APIClient, APITransactionTestCase

from authentication.services.tokens import TokenService
from shared.db import use_operator
from shared.tests.core_fixtures import person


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
