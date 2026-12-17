from pathlib import Path

from shared.db.roles import quoted_roles


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    source = Path(__file__).with_suffix(".sql").read_text()
    with schema_editor.connection.cursor() as cursor:
        operator, migrate, operator_role, app_role = quoted_roles(cursor, ("operator", "migrate"), ("operator", "app"))
        cursor.execute(source.replace("__OPERATOR__", operator).replace("__MIGRATE__", migrate))
        cursor.execute("ALTER TABLE tokens_classrightsrevision ENABLE ROW LEVEL SECURITY")
        cursor.execute("ALTER TABLE tokens_classrightsrevision FORCE ROW LEVEL SECURITY")
        cursor.execute(f"REVOKE ALL ON tokens_classrightsrevision FROM {app_role}")
        cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON tokens_classrightsrevision TO {operator_role}")
