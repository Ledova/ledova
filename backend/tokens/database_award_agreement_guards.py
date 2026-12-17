from pathlib import Path

from shared.db.install import install_database_sql
from tokens.database_mirror_guards import _function


def install(apps, schema_editor):
    source = Path(__file__).with_name("database_award_guards.sql").read_text()
    names = ("tokens_register_grant_terms_evidence_matches", "tokens_guard_register_grant")
    install_database_sql("\n".join(_function(source, name) for name in names), schema_editor)
