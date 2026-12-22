from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITransactionTestCase

from authentication.admin.signup_invitation import SignupInvitationForm
from authentication.models import SignupInvitation
from authentication.services.signup_access import COMPANY_NOT_INVITED, NOT_INVITED
from companies.models import Company
from companies.services.team import revoke_company_appointment
from shared.db import use_operator
from shared.tests.core_fixtures import PASSWORD, CoreFixtures, person
from users.services import lifecycle

COMPANY = {
    "name": "Synthetic Invited Pty Ltd",
    "acn": "987654320",
    "companyType": "pty",
    "primaryContact": {"firstName": "Ada", "lastName": "Example"},
}


@override_settings(SIGNUP_INVITE_ONLY=True)
class SignupInvitationTest(CoreFixtures, APITransactionTestCase):
    def setUp(self):
        super().setUp()
        self.codes = self.enterContext(patch("authentication.views.user.EmailCodeService.send"))

    def sign_up(self, email):
        return APIClient().post(
            "/api/signup/", {"email": email, "password": PASSWORD, "passwordConfirm": PASSWORD}, format="json"
        )

    def assert_refused(self, email):
        response = self.sign_up(email)
        self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(response.json(), {"email": [NOT_INVITED]})
        self.codes.assert_not_called()
        with use_operator():
            self.assertFalse(get_user_model().objects.filter(email=email).exists())

    def operator_invites(self, email, **fields):
        with use_operator():
            form = SignupInvitationForm({"email": email, **fields})
            self.assertTrue(form.is_valid(), form.errors)
            return form.save()

    def test_only_invited_addresses_can_open_an_account(self):
        self.assert_refused("stranger@example.test")
        self.operator_invites(" Invited@Example.TEST ")
        response = self.sign_up("invited@example.test")
        self.assertEqual(response.status_code, 201, response.content)
        self.codes.assert_called_once()

    def test_a_pending_member_invitation_admits_its_recipient(self):
        invited, _ = self.invite(self.invitation_payload(intended_email="member@example.test"))
        self.assertEqual(invited.status_code, 201, invited.content)
        later = timezone.now() + timedelta(days=8)
        with patch("tokens.services.member_access.timezone.now", return_value=later):
            self.assert_refused("member@example.test")
        self.assertEqual(self.sign_up("member@example.test").status_code, 201)

    def test_a_deleted_member_invitation_admits_nobody(self):
        invited, _ = self.invite(self.invitation_payload(intended_email="member@example.test"))
        deleted = self.client.delete(f"/api/v1/tokens/member-invitations/{invited.json()['uuid']}/")
        self.assertEqual(deleted.status_code, 204, deleted.content)
        self.assert_refused("member@example.test")

    def test_existing_accounts_sign_in_and_resume_without_an_invitation(self):
        signed_in = APIClient().post("/api/signin/", {"email": self.owner.email, "password": PASSWORD}, format="json")
        self.assertEqual(signed_in.status_code, 200, signed_in.content)
        with use_operator():
            self.profile.is_signup_completed = False
            self.profile.save(update_fields=["is_signup_completed"])
        self.assertEqual(self.sign_up(self.owner.email).status_code, 201)

    def test_an_unfinished_signup_cannot_move_to_an_uninvited_address(self):
        user, profile = person("unfinished")
        with use_operator():
            profile.is_signup_completed = False
            profile.save(update_fields=["is_signup_completed"])
        self.client.force_authenticate(user)
        payload = {"email": "stranger@example.test", "currentPassword": PASSWORD}
        response = self.client.post("/api/restart-signup/", payload, format="json")
        self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(response.json(), {"email": [NOT_INVITED]})

    def test_registering_a_company_needs_an_operator_invitation_that_allows_it(self):
        user, profile = person("invited")
        with use_operator():
            profile.is_signup_completed = False
            profile.save(update_fields=["is_signup_completed"])
        invitation = self.operator_invites(user.email)
        self.client.force_authenticate(user)
        account = self.client.get("/api/user-accounts/").json()
        self.assertIs(account["canRegisterCompany"], False)
        endpoint = f"/api/user-accounts/{account['uuid']}/"
        role = self.client.patch(endpoint, {"role": "company"}, format="json")
        self.assertEqual(role.json(), {"role": [COMPANY_NOT_INVITED]})
        refused = self.client.post("/api/v1/companies/", COMPANY, format="json")
        self.assertEqual(refused.status_code, 403, refused.content)
        with use_operator():
            self.assertFalse(Company.objects.filter(owner=user).exists())
            SignupInvitation.objects.filter(pk=invitation.pk).update(may_register_company=True)
        self.assertEqual(self.client.patch(endpoint, {"role": "company"}, format="json").status_code, 200)
        self.assertIs(self.client.get("/api/user-accounts/").json()["canRegisterCompany"], True)
        registered = self.client.post("/api/v1/companies/", COMPANY, format="json")
        self.assertEqual(registered.status_code, 201, registered.content)

    def test_a_saved_draft_company_keeps_the_company_account_type(self):
        user, profile = person("drafting")
        with use_operator():
            profile.is_signup_completed = False
            profile.save(update_fields=["is_signup_completed"])
        self.client.force_authenticate(user)
        with override_settings(SIGNUP_INVITE_ONLY=False):
            self.assertEqual(self.client.post("/api/v1/companies/", COMPANY, format="json").status_code, 201)
        account = self.client.get("/api/user-accounts/").json()
        self.assertIs(account["canRegisterCompany"], True)
        role = self.client.patch(f"/api/user-accounts/{account['uuid']}/", {"role": "company"}, format="json")
        self.assertEqual(role.status_code, 200, role.content)
        another = self.client.post("/api/v1/companies/", COMPANY, format="json")
        self.assertEqual(another.status_code, 403, another.content)

    def test_an_invitation_from_a_revoked_administrator_admits_nobody(self):
        invited, _ = self.invite(self.invitation_payload(intended_email="member@example.test"))
        self.assertEqual(invited.status_code, 201, invited.content)
        self.appoint_admin()
        revoke_company_appointment(requester=self.owner, appointment_id=self.appointment.pk)
        self.assert_refused("member@example.test")

    def test_closing_an_account_removes_its_invitation(self):
        self.operator_invites(self.foreign.email)
        with patch("users.services.lifecycle.require_live_session"), use_operator():
            lifecycle.delete_account(self.foreign, current_password=PASSWORD, session_jti=None)
        with use_operator():
            self.assertFalse(SignupInvitation.objects.exists())

    def test_open_signup_needs_no_invitation(self):
        self.assertIs(APIClient().get("/api/auth/verify/").json()["signupInviteOnly"], True)
        with override_settings(SIGNUP_INVITE_ONLY=False):
            self.assertIs(APIClient().get("/api/auth/verify/").json()["signupInviteOnly"], False)
            self.assertEqual(self.sign_up("stranger@example.test").status_code, 201)
            self.assertIs(self.client.get("/api/user-accounts/").json()["canRegisterCompany"], True)
