from pathlib import Path

from shared.db.install import function_source, install_database_sql


def install(apps, schema_editor):
    source = Path(__file__).with_name("core.sql").read_text()
    install_database_sql(function_source(source, "companies_guard_administration"), schema_editor)
