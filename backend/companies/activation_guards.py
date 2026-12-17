from pathlib import Path

from shared.db.install import install_database_file

TABLE = "companies_companyactivation"


def install(apps, schema_editor):
    install_database_file(Path(__file__).with_suffix(".sql"), schema_editor, table=TABLE, require_table=True)
