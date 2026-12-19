from django.db import migrations

from shared.db.install import function_source, guard_path, install_database_sql
from shared.db.policy_sql import install as install_policies

RETIRED_TABLES = (
    "tokens_registercorrection",
    "tokens_registercorrectiondecision",
    "tokens_registerparticularschangedecision",
)

REPLACED = (
    "companies_class_receipt_listed",
    "companies_receipt_subject",
    "companies_guard_disposal",
)

REMOVED = """
DROP TRIGGER IF EXISTS tokens_register_correction_identity ON tokens_registercorrection;
DROP TRIGGER IF EXISTS tokens_register_correction_decision_guard ON tokens_registercorrectiondecision;
DROP TRIGGER IF EXISTS tokens_register_particulars_decision_guard ON tokens_registerparticularschangedecision;
DROP FUNCTION IF EXISTS public.tokens_guard_register_correction();
DROP FUNCTION IF EXISTS public.tokens_guard_register_correction_decision();
DROP FUNCTION IF EXISTS public.tokens_guard_register_particulars_decision();
DROP FUNCTION IF EXISTS public.tokens_register_particulars_approved(uuid, timestamp with time zone);
DROP FUNCTION IF EXISTS public.tokens_register_particulars_decision_digest(uuid, text, bigint, uuid, text);
"""


def remove_correction_guards(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("SET LOCAL row_security = off")
        found = {}
        for table in RETIRED_TABLES:
            cursor.execute(f"SELECT count(*) FROM {table}")
            found[table] = cursor.fetchone()[0]
    kept = {table: count for table, count in found.items() if count}
    if kept:
        raise RuntimeError(
            f"Found retained correction or particulars decision rows {kept}; "
            "reset this database (make dev-clean) before migrating."
        )
    source = guard_path("companies", "disposal").read_text()
    install_database_sql("\n".join(function_source(source, name) for name in REPLACED), schema_editor)
    install_policies(schema_editor)
    schema_editor.execute(REMOVED)


class Migration(migrations.Migration):

    dependencies = [
        ("tokens", "0001_initial"),
        ("companies", "0003_remove_legacy_owner_sources"),
        ("shared", "0001_database_guards"),
    ]

    operations = [
        migrations.RunPython(remove_correction_guards, migrations.RunPython.noop),
        migrations.RemoveConstraint(
            model_name="registercorrection",
            name="register_correction_exact_provenance",
        ),
        migrations.RemoveConstraint(
            model_name="registercorrectiondecision",
            name="one_register_correction_decision_per_key",
        ),
        migrations.RemoveConstraint(
            model_name="registercorrectiondecision",
            name="one_register_correction_outcome",
        ),
        migrations.RemoveConstraint(
            model_name="registerparticularschangedecision",
            name="one_register_particulars_decision_per_key",
        ),
        migrations.RemoveConstraint(
            model_name="registerparticularschangedecision",
            name="one_register_particulars_outcome",
        ),
        migrations.RemoveField(
            model_name="registercorrectiondecision",
            name="appointment",
        ),
        migrations.RemoveField(
            model_name="registercorrectiondecision",
            name="decided_by",
        ),
        migrations.RemoveField(
            model_name="registercorrectiondecision",
            name="register_correction",
        ),
        migrations.RemoveField(
            model_name="registerparticularschangedecision",
            name="appointment",
        ),
        migrations.RemoveField(
            model_name="registerparticularschangedecision",
            name="decided_by",
        ),
        migrations.RemoveField(
            model_name="registerparticularschangedecision",
            name="register_particulars_change",
        ),
        migrations.DeleteModel(
            name="RegisterCorrection",
        ),
        migrations.DeleteModel(
            name="RegisterCorrectionDecision",
        ),
        migrations.DeleteModel(
            name="RegisterParticularsChangeDecision",
        ),
    ]
