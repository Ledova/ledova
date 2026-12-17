from pathlib import Path

from shared.db.roles import quoted_roles

TABLE = "companies_companyactivation"
SQL = Path(__file__).with_suffix(".sql").read_text()


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("SELECT to_regclass(%s) IS NOT NULL", [TABLE])
        if not cursor.fetchone()[0]:
            return
        operator, migrate = quoted_roles(cursor, ("operator", "migrate"))
        cursor.execute(SQL.replace("@OPERATOR_ROLE@", operator).replace("@MIGRATE_ROLE@", migrate))
        cursor.execute(f"ALTER TABLE {TABLE} ENABLE ROW LEVEL SECURITY")
        cursor.execute(f"ALTER TABLE {TABLE} FORCE ROW LEVEL SECURITY")
        app, operator = quoted_roles(cursor, (), ("app", "operator"))
        cursor.execute(f"REVOKE ALL ON {TABLE} FROM {app}")
        cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {TABLE} TO {operator}")
