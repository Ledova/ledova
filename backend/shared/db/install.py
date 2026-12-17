from pathlib import Path

from shared.db.roles import quoted_roles


def install_database_file(path, schema_editor, table=None, require_table=False):
    if schema_editor.connection.vendor != "postgresql":
        return False
    source = Path(path).with_suffix(".sql").read_text()
    with schema_editor.connection.cursor() as cursor:
        if require_table:
            cursor.execute(f"SELECT to_regclass('public.{table}') IS NOT NULL")
            if not cursor.fetchone()[0]:
                return False
        if table:
            operator, migrate, operator_role, app_role = quoted_roles(
                cursor, ("operator", "migrate"), ("operator", "app")
            )
        else:
            operator, migrate = quoted_roles(cursor, ("operator", "migrate"))
        cursor.execute(source.replace("__OPERATOR__", operator).replace("__MIGRATE__", migrate))
        if table:
            cursor.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
            cursor.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
            cursor.execute(f"REVOKE ALL ON {table} FROM {app_role}")
            cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {table} TO {operator_role}")
    return True
