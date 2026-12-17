from pathlib import Path

from shared.db.roles import quoted_roles


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        operator, migrate = quoted_roles(cursor, ("operator", "migrate"))
        cursor.execute(
            Path(__file__)
            .with_suffix(".sql")
            .read_text()
            .replace("@OPERATOR_ROLE@", operator)
            .replace("@MIGRATE_ROLE@", migrate)
        )
        cursor.execute("ALTER TABLE companies_companysignuptermsacceptance ENABLE ROW LEVEL SECURITY")
        cursor.execute("ALTER TABLE companies_companysignuptermsacceptance FORCE ROW LEVEL SECURITY")
        app, operator = quoted_roles(cursor, (), ("app", "operator"))
        cursor.execute(f"REVOKE ALL ON companies_companysignuptermsacceptance FROM {app}")
        cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON companies_companysignuptermsacceptance TO {operator}")
