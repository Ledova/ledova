from django.db import migrations


def remove_content_type(apps, schema_editor):
    apps.get_model("contenttypes", "ContentType").objects.using(schema_editor.connection.alias).filter(
        app_label="feature_flags", model="featureflag"
    ).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("contenttypes", "0002_remove_content_type_name"),
        ("feature_flags", "0001_initial"),
        ("tokens", "0017_remove_trading"),
    ]

    operations = [
        migrations.DeleteModel(
            name="FeatureFlag",
        ),
        migrations.RunPython(remove_content_type),
    ]
