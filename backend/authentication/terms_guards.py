from pathlib import Path

from shared.db.roles import quoted_roles


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        operator_literal, migrate_literal, app, operator = quoted_roles(
            cursor, ("operator", "migrate"), ("app", "operator")
        )
        cursor.execute(
            Path(__file__)
            .with_suffix(".sql")
            .read_text()
            .replace("@OPERATOR_ROLE@", operator_literal)
            .replace("@MIGRATE_ROLE@", migrate_literal)
        )
        cursor.execute("ALTER TABLE authentication_termsacceptance ENABLE ROW LEVEL SECURITY")
        cursor.execute("ALTER TABLE authentication_termsacceptance FORCE ROW LEVEL SECURITY")
        cursor.execute(f"REVOKE ALL ON authentication_termsacceptance FROM {app}")
        cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON authentication_termsacceptance TO {operator}")
