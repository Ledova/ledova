from django.db import migrations

TASKS = (
    "assets.sync_all_assets",
    "assets.sync_exchange_rates",
)


def remove_types_and_jobs(apps, schema_editor):
    alias = schema_editor.connection.alias
    apps.get_model("contenttypes", "ContentType").objects.using(alias).filter(app_label="assets").delete()
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM procrastinate_jobs WHERE status = 'todo' AND task_name = ANY(%s)", [list(TASKS)]
            )


class Migration(migrations.Migration):

    dependencies = [
        ("assets", "0002_remove_nav_and_par_prices"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("wallets", "0002_remove_wallets"),
    ]

    operations = [
        migrations.RemoveIndex(
            model_name="asset",
            name="idx_asset_symbol",
        ),
        migrations.RemoveIndex(
            model_name="asset",
            name="idx_asset_type",
        ),
        migrations.RemoveIndex(
            model_name="assetchaindeployment",
            name="idx_deploy_chain_contract",
        ),
        migrations.RemoveConstraint(
            model_name="assetchaindeployment",
            name="unique_asset_chain",
        ),
        migrations.RemoveConstraint(
            model_name="assetchaindeployment",
            name="unique_chain_contract",
        ),
        migrations.RemoveIndex(
            model_name="assetsnapshot",
            name="idx_snap_asset_time",
        ),
        migrations.RemoveIndex(
            model_name="assetsnapshot",
            name="idx_snap_time",
        ),
        migrations.RemoveConstraint(
            model_name="assetsnapshot",
            name="unique_asset_snapshot",
        ),
        migrations.AlterUniqueTogether(
            name="exchangerate",
            unique_together=None,
        ),
        migrations.RemoveIndex(
            model_name="exchangerate",
            name="idx_exchange_rate_pair",
        ),
        migrations.DeleteModel(
            name="ExchangeRate",
        ),
        migrations.RemoveField(
            model_name="assetsnapshot",
            name="asset",
        ),
        migrations.DeleteModel(
            name="AssetChainDeployment",
        ),
        migrations.DeleteModel(
            name="Asset",
        ),
        migrations.DeleteModel(
            name="AssetSnapshot",
        ),
        migrations.RunPython(remove_types_and_jobs),
    ]
