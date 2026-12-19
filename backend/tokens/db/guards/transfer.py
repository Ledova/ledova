from pathlib import Path

from shared.db.install import function_source, install_database_sql

FUNCTIONS = (
    "tokens_register_transfer_ready",
    "tokens_register_transfer_decision_digest",
    "tokens_check_register_transfer_decision",
)


def install(apps, schema_editor):
    source = Path(__file__).with_name("core.sql").read_text()
    install_database_sql("\n".join(function_source(source, name) for name in FUNCTIONS), schema_editor)
