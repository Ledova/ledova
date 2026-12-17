from django.db import migrations

import shared.database_setup


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("admin", "0003_logentry_add_action_flag_choices"),
        ("auth", "0012_alter_user_first_name_max_length"),
        ("authentication", "0001_initial"),
        ("companies", "0001_initial"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("operators", "0001_initial"),
        ("procrastinate", "0041_post_retry_failed_job"),
        ("sessions", "0001_initial"),
        ("token_blacklist", "0013_alter_blacklistedtoken_options_and_more"),
        ("tokens", "0001_initial"),
        ("users", "0001_initial"),
    ]

    operations = [migrations.RunPython(shared.database_setup.install)]
