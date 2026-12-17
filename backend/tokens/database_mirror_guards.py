import re
from pathlib import Path

from shared.db.install import install_database_sql

SQL = Path(__file__).with_suffix(".sql").read_text()


def _function(source, name):
    matches = list(
        re.finditer(
            rf"CREATE (?:OR REPLACE )?FUNCTION (?:public[.])?{re.escape(name)}\("
            r".*?(?P<tag>\$[A-Za-z0-9_]*\$).*?(?P=tag);",
            source,
            re.DOTALL,
        )
    )
    if not matches:
        raise ValueError(f"Missing register guard {name}")
    return matches[-1].group().replace("CREATE FUNCTION", "CREATE OR REPLACE FUNCTION", 1)


def install_member_validation(apps, schema_editor):
    install_database_sql(_function(SQL, "tokens_mirror_members_valid"), schema_editor)


def install(apps, schema_editor):
    source = Path(__file__).with_name("database_guards.sql").read_text()
    guard = _function(source, "tokens_guard_register_import")
    retained = "    IF TG_OP = 'DELETE' THEN\n        RAISE EXCEPTION 'Retain register imports"
    guard = guard.replace(
        retained,
        "    IF (TG_OP = 'DELETE' AND OLD.source_reference <> '') OR NEW.source_reference <> '' THEN\n"
        "        RETURN tokens_validate_mirror_import(NEW, OLD, TG_OP);\n    END IF;\n" + retained,
        1,
    )
    entry = _function(source, "tokens_guard_register_entry").replace(
        "('opening', 'issue', 'transfer', 'cessation')",
        "('opening', 'issue', 'transfer', 'cessation', 'mirror_correction')",
    )
    install_database_sql(SQL + "\n" + guard + "\n" + entry, schema_editor)
