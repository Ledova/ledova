from django.db import migrations

TASKS = (
    "compliance.tasks.run_batch_monitoring",
    "compliance.tasks.screen_transaction",
)


def remove_types_and_jobs(apps, schema_editor):
    alias = schema_editor.connection.alias
    apps.get_model("contenttypes", "ContentType").objects.using(alias).filter(app_label="compliance").delete()
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM procrastinate_jobs WHERE status = 'todo' AND task_name = ANY(%s)", [list(TASKS)]
            )


class Migration(migrations.Migration):

    dependencies = [
        ("compliance", "0002_remove_identity_screening"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("tokens", "0018_retire_chain_guards"),
    ]

    operations = [
        migrations.AlterUniqueTogether(
            name="alertchecklistitem",
            unique_together=None,
        ),
        migrations.RemoveIndex(
            model_name="alertchecklistitem",
            name="compliance__alert_i_442a53_idx",
        ),
        migrations.RemoveIndex(
            model_name="alertchecklistitem",
            name="compliance__complet_4f5d06_idx",
        ),
        migrations.RemoveIndex(
            model_name="alertchecklistitem",
            name="compliance__is_comp_c617a3_idx",
        ),
        migrations.AlterUniqueTogether(
            name="alertprocedurestep",
            unique_together=None,
        ),
        migrations.RemoveIndex(
            model_name="alertprocedurestep",
            name="compliance__templat_0b198f_idx",
        ),
        migrations.RemoveIndex(
            model_name="alertprocedurestep",
            name="compliance__is_requ_780ac9_idx",
        ),
        migrations.RemoveIndex(
            model_name="compliancealert",
            name="compliance__status_894b2d_idx",
        ),
        migrations.RemoveIndex(
            model_name="compliancealert",
            name="compliance__user_ac_37e6e0_idx",
        ),
        migrations.RemoveIndex(
            model_name="compliancealert",
            name="compliance__severit_731a48_idx",
        ),
        migrations.RemoveIndex(
            model_name="compliancealert",
            name="compliance__trigger_de7ae5_idx",
        ),
        migrations.RemoveIndex(
            model_name="compliancealert",
            name="compliance__smr_req_3b84c1_idx",
        ),
        migrations.RemoveIndex(
            model_name="compliancealert",
            name="compliance__account_5b5912_idx",
        ),
        migrations.RemoveField(
            model_name="alertprocedurestep",
            name="template",
        ),
        migrations.RemoveField(
            model_name="compliancealert",
            name="assigned_to",
        ),
        migrations.RemoveField(
            model_name="compliancealert",
            name="monitoring_rule",
        ),
        migrations.RemoveField(
            model_name="compliancealert",
            name="resolved_by",
        ),
        migrations.RemoveField(
            model_name="compliancealert",
            name="transaction",
        ),
        migrations.RemoveField(
            model_name="compliancealert",
            name="user_account",
        ),
        migrations.DeleteModel(
            name="AlertChecklistItem",
        ),
        migrations.DeleteModel(
            name="AlertProcedureStep",
        ),
        migrations.DeleteModel(
            name="AlertProcedureTemplate",
        ),
        migrations.DeleteModel(
            name="MonitoringRule",
        ),
        migrations.DeleteModel(
            name="ComplianceAlert",
        ),
        migrations.RunPython(remove_types_and_jobs),
    ]
