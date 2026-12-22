from unittest.mock import patch

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connections
from django.test import TestCase

from shared.db import MIGRATE_ALIAS, policies, policy_sql, scalar

TRIGGER_TYPE_INSERT = 4


class DatabaseGuardsTest(TestCase):
    def test_disposal_receipts_have_narrower_grants_than_other_operator_tables(self):
        with connections[MIGRATE_ALIAS].cursor() as cursor:
            cursor.execute(
                """
                SELECT privilege,
                       has_table_privilege(%s, 'companies_companydisposal', privilege),
                       has_table_privilege(%s, 'companies_companydisposal', privilege)
                  FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS privilege
                """,
                [settings.RLS_ROLES["app"], settings.RLS_ROLES["operator"]],
            )
            permissions = cursor.fetchall()
        self.assertEqual([right for right, app, _ in permissions if app], [])
        self.assertCountEqual([right for right, _, operator in permissions if operator], ["SELECT", "INSERT", "UPDATE"])

    def test_award_adjustment_authority_is_rechecked_at_commit(self):
        with connections[MIGRATE_ALIAS].cursor() as cursor:
            cursor.execute(
                """
                SELECT tgrelid::regclass::text FROM pg_trigger
                 WHERE tgrelid IN ('tokens_registerawardend'::regclass, 'tokens_registerawardvestingreversal'::regclass)
                   AND tgfoid = 'tokens_check_employee_award_authority()'::regprocedure
                   AND tgdeferrable AND tginitdeferred AND tgenabled = 'O'
                   AND (tgtype & %s) <> 0
                """,
                [TRIGGER_TYPE_INSERT],
            )
            self.assertCountEqual(
                [row[0] for row in cursor.fetchall()],
                ["tokens_registerawardend", "tokens_registerawardvestingreversal"],
            )

    def test_future_catalogue_changes_are_detected_without_replaying_them(self):
        with (
            patch.dict(policies.POLICIES, {"auth_group": ("false", "false")}),
            patch.dict(policies.HELPERS, {"app_future_ids": "SELECT NULL::uuid"}),
        ):
            with connections[MIGRATE_ALIAS].schema_editor(atomic=False) as editor:
                policy_sql.install(editor)
                policy_sql.grant_reachable_tables(editor)

            self.assertFalse(
                scalar(
                    "SELECT has_table_privilege(%s, 'auth_group', 'SELECT')", [settings.RLS_ROLES["app"]], MIGRATE_ALIAS
                )
            )
            with self.assertRaises(CommandError) as drift:
                call_command("check_rls_catalogue")
            self.assertIn("auth_group_read", str(drift.exception))
            self.assertIn("app_future_ids", str(drift.exception))
