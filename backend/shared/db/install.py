from dataclasses import dataclass
from pathlib import Path
from string import Template

import sqlparse

from shared.db.roles import quoted_roles

BACKEND = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Guard:
    app: str
    family: str
    operator_tables: tuple[str, ...] = ()
    if_table: str | None = None


class GuardSQL(Template):
    delimiter = "@@"


def guard_path(app, name):
    return BACKEND / app / "db" / "guards" / "v1" / f"{name}.sql"


def _roles(cursor):
    roles = ("operator", "migrate", "app")
    values = quoted_roles(cursor, roles, roles)
    return dict(
        zip(
            ("operator_role", "migrate_role", "app_role", "operator_ident", "migrate_ident", "app_ident"),
            values,
            strict=True,
        )
    )


def install_guards(schema_editor, guards):
    if schema_editor.connection.vendor != "postgresql":
        return
    protection = GuardSQL(guard_path("shared", "operator_table").read_text())
    with schema_editor.connection.cursor() as cursor:
        roles = _roles(cursor)
        for guard in guards:
            if guard.if_table:
                cursor.execute("SELECT to_regclass(%s) IS NOT NULL", [f"public.{guard.if_table}"])
                if not cursor.fetchone()[0]:
                    continue
            source = guard_path(guard.app, guard.family).read_text()
            cursor.execute(GuardSQL(source).substitute(roles))
            for table in guard.operator_tables:
                cursor.execute(protection.substitute(roles, table=schema_editor.quote_name(table)))


def function_source(source, name):
    prefix = f"CREATE OR REPLACE FUNCTION public.{name}("
    matches = [statement for statement in sqlparse.split(source) if statement.startswith(prefix)]
    if len(matches) != 1:
        raise ValueError(f"Expected one database guard function {name}, found {len(matches)}")
    return matches[0]


def install_database_sql(source, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(GuardSQL(source).substitute(_roles(cursor)))
