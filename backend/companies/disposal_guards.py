from pathlib import Path

from django.conf import settings


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            "SELECT quote_literal(%s), quote_literal(%s), quote_ident(%s), quote_ident(%s)",
            [
                settings.RLS_ROLES["operator"],
                settings.RLS_ROLES["migrate"],
                settings.RLS_ROLES["operator"],
                settings.RLS_ROLES["app"],
            ],
        )
        operator, migrate, operator_role, app_role = cursor.fetchone()
        source = Path(__file__).with_suffix(".sql").read_text()
        cursor.execute(source.replace("@OPERATOR_ROLE@", operator).replace("@MIGRATE_ROLE@", migrate))
        cursor.execute(
            f"GRANT EXECUTE ON FUNCTION companies_disposal_allows(text, uuid) TO {operator_role}, {app_role}"
        )
        cursor.execute(
            f"GRANT EXECUTE ON FUNCTION companies_class_receipt_listed(jsonb) TO {operator_role}, {app_role}"
        )
        cursor.execute(
            f"GRANT EXECUTE ON FUNCTION companies_receipt_subject(text, jsonb) TO {operator_role}, {app_role}"
        )
        cursor.execute(f"GRANT EXECUTE ON FUNCTION companies_entry_disposal_register() TO {operator_role}, {app_role}")
        cursor.execute("SELECT to_regclass('public.companies_companydisposal') IS NOT NULL")
        if cursor.fetchone()[0]:
            cursor.execute("ALTER TABLE companies_companydisposal ENABLE ROW LEVEL SECURITY")
            cursor.execute("ALTER TABLE companies_companydisposal FORCE ROW LEVEL SECURITY")
            cursor.execute("DROP TRIGGER IF EXISTS companies_disposal_receipt ON companies_companydisposal")
            cursor.execute(
                "CREATE TRIGGER companies_disposal_receipt BEFORE INSERT OR UPDATE OR DELETE "
                "ON companies_companydisposal FOR EACH ROW EXECUTE FUNCTION companies_guard_disposal()"
            )
            cursor.execute(f"REVOKE ALL ON companies_companydisposal FROM {app_role}, {operator_role}")
            cursor.execute(f"GRANT SELECT, INSERT, UPDATE ON companies_companydisposal TO {operator_role}")
