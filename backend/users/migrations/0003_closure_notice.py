from django.db import migrations, models

from shared.db.install import function_source, guard_path, install_database_sql


def replace_disposal_guard(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    source = guard_path("companies", "disposal").read_text()
    install_database_sql(function_source(source, "companies_guard_disposal"), schema_editor)


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0002_remove_financial_profile"),
        ("companies", "0003_remove_legacy_owner_sources"),
        ("tokens", "0002_remove_correction_family"),
        ("shared", "0001_database_guards"),
    ]

    operations = [
        migrations.AddField(
            model_name="useraccount",
            name="closure_notice_sent_at",
            field=models.DateTimeField(blank=True, editable=False, null=True),
        ),
        migrations.RunPython(replace_disposal_guard, migrations.RunPython.noop),
    ]
