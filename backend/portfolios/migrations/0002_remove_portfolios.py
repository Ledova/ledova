from django.db import migrations


def remove_types_and_jobs(apps, schema_editor):
    alias = schema_editor.connection.alias
    apps.get_model("contenttypes", "ContentType").objects.using(alias).filter(app_label="portfolios").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("contenttypes", "0002_remove_content_type_name"),
        ("portfolios", "0001_initial"),
        ("tokens", "0018_retire_chain_guards"),
    ]

    operations = [
        migrations.DeleteModel(
            name="Portfolio",
        ),
        migrations.RunPython(remove_types_and_jobs),
    ]
