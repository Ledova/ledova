from pathlib import Path

from shared.db.install import function_source, install_database_sql

SQL = Path(__file__).with_suffix(".sql").read_text()


def install_member_validation(apps, schema_editor):
    install_database_sql(function_source(SQL, "tokens_mirror_members_valid"), schema_editor)


def install(apps, schema_editor):
    source = Path(__file__).with_name("core.sql").read_text()
    guard = function_source(source, "tokens_guard_register_import")
    retained = "    IF TG_OP = 'DELETE' THEN\n        RAISE EXCEPTION 'Retain register imports"
    guard = guard.replace(
        retained,
        "    IF (TG_OP = 'DELETE' AND OLD.source_reference <> '') OR NEW.source_reference <> '' THEN\n"
        "        RETURN tokens_validate_mirror_import(NEW, OLD, TG_OP);\n    END IF;\n" + retained,
        1,
    )
    entry = function_source(source, "tokens_guard_register_entry").replace(
        "('opening', 'issue', 'transfer', 'cessation')",
        "('opening', 'issue', 'transfer', 'cessation', 'mirror_correction')",
    )
    install_database_sql(SQL + "\n" + guard + "\n" + entry, schema_editor)
