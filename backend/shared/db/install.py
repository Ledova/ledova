from pathlib import Path

from shared.db.roles import quoted_roles


def install_database_file(path, schema_editor, table=None, require_table=False):
    return install_database_sql(
        Path(path).with_suffix(".sql").read_text(), schema_editor, table=table, require_table=require_table
    )


def database_file_installer(path, *, table=None, require_table=False):
    def install(apps, schema_editor):
        return install_database_file(path, schema_editor, table=table, require_table=require_table)

    return install


def install_database_sql(source, schema_editor, table=None, require_table=False):
    if schema_editor.connection.vendor != "postgresql":
        return False
    with schema_editor.connection.cursor() as cursor:
        if require_table:
            cursor.execute(f"SELECT to_regclass('public.{table}') IS NOT NULL")
            if not cursor.fetchone()[0]:
                return False
        operator, migrate, app, operator_role, app_role = quoted_roles(
            cursor, ("operator", "migrate", "app"), ("operator", "app")
        )
        for token, value in {
            "__OPERATOR__": operator,
            "__MIGRATE__": migrate,
            "__APP__": app,
            "@OPERATOR_ROLE@": operator,
            "@MIGRATE_ROLE@": migrate,
            "@APP_ROLE@": app,
        }.items():
            source = source.replace(token, value)
        cursor.execute(source)
        if table:
            cursor.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
            cursor.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
            cursor.execute(f"REVOKE ALL ON {table} FROM {app_role}")
            cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {table} TO {operator_role}")
    return True
