from pathlib import Path

from shared.db.roles import quoted_roles

SQL = Path(__file__).with_suffix(".sql").read_text()


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        app, migrate = quoted_roles(cursor, ("app", "migrate"))
        cursor.execute(SQL.replace("@APP_ROLE@", app).replace("@MIGRATE_ROLE@", migrate))
