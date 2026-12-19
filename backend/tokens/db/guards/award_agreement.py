from pathlib import Path

from shared.db.install import function_source, install_database_sql


def install(apps, schema_editor):
    source = Path(__file__).with_name("award.sql").read_text()
    names = ("tokens_register_grant_terms_evidence_matches", "tokens_guard_register_grant")
    install_database_sql("\n".join(function_source(source, name) for name in names), schema_editor)
