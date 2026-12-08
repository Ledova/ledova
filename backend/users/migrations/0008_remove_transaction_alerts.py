from django.db import migrations

TASKS = ("users.tasks.notifications.send_transaction_notification",)


def remove_types_and_jobs(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM procrastinate_jobs WHERE status = 'todo' AND task_name = ANY(%s)", [list(TASKS)]
            )


class Migration(migrations.Migration):

    dependencies = [
        ("tokens", "0018_retire_chain_guards"),
        ("users", "0007_remove_account_profile_details"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="userpreferences",
            name="transaction_alerts",
        ),
        migrations.RunPython(remove_types_and_jobs),
    ]
