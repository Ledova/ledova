from pathlib import Path

from shared.db.install import install_database_sql
from tokens.database_mirror_guards import _function


def install(apps, schema_editor):
    source = Path(__file__).with_name("database_guards.sql").read_text()
    install_database_sql(_function(source, "companies_guard_administration"), schema_editor)
