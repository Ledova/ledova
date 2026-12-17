from pathlib import Path

from shared.db.install import install_database_sql
from tokens.database_mirror_guards import _function

FUNCTIONS = (
    "tokens_register_transfer_ready",
    "tokens_register_transfer_decision_digest",
    "tokens_check_register_transfer_decision",
)


def install(apps, schema_editor):
    source = Path(__file__).with_name("database_guards.sql").read_text()
    install_database_sql("\n".join(_function(source, name) for name in FUNCTIONS), schema_editor)
