import re
from pathlib import Path

from shared.db.roles import quoted_roles

BACKEND = Path(__file__).resolve().parents[2]


def guard_path(app, name):
    return BACKEND / app / "db" / "guards" / f"{name}.sql"


def guard_file(app, name, *, table=None, require_table=False):
    return database_file_installer(guard_path(app, name), table=table, require_table=require_table)


def function_source(source, name):
    matches = list(
        re.finditer(
            rf"CREATE (?:OR REPLACE )?FUNCTION (?:public[.])?{re.escape(name)}\("
            r".*?(?P<tag>\$[A-Za-z0-9_]*\$).*?(?P=tag);",
            source,
            re.DOTALL,
        )
    )
    if not matches:
        raise ValueError(f"Missing database guard function {name}")
    return matches[-1].group().replace("CREATE FUNCTION", "CREATE OR REPLACE FUNCTION", 1)


def install_database_file(path, schema_editor, table=None, require_table=False):
    return install_database_sql(
        Path(path).with_suffix(".sql").read_text(), schema_editor, table=table, require_table=require_table
    )


def database_file_installer(path, *, table=None, require_table=False):
    def install(apps, schema_editor):
        return install_database_file(path, schema_editor, table=table, require_table=require_table)

    return install


def install_database_sql(source, schema_editor, table=None, require_table=False, extra_tables=()):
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
        tables = ((table,) if table else ()) + tuple(extra_tables)
        for name in tables:
            cursor.execute(f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY")
            cursor.execute(f"ALTER TABLE {name} FORCE ROW LEVEL SECURITY")
        for name in tables:
            cursor.execute(f"REVOKE ALL ON {name} FROM {app_role}")
            cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {name} TO {operator_role}")
    return True
