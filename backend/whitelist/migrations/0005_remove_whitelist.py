from django.db import migrations

TASKS = (
    "whitelist.tasks.company_wallet.execute_company_wallet_change",
    "whitelist.tasks.recovery.recover_whitelist_changes",
    "whitelist.tasks.refresh.refresh_whitelist_approvals",
    "whitelist.tasks.refresh.refresh_whitelist_targets",
    "whitelist.tasks.sync.sync_all_entries",
)


def remove_types_and_jobs(apps, schema_editor):
    alias = schema_editor.connection.alias
    apps.get_model("contenttypes", "ContentType").objects.using(alias).filter(app_label="whitelist").delete()
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM procrastinate_jobs WHERE status = 'todo' AND task_name = ANY(%s)", [list(TASKS)]
            )


class Migration(migrations.Migration):

    dependencies = [
        ("contenttypes", "0002_remove_content_type_name"),
        ("tokens", "0019_remove_chain"),
        ("whitelist", "0004_remove_identity_facts"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="companywalletinstruction",
            name="company_wallet_instruction_source",
        ),
        migrations.RemoveConstraint(
            model_name="companywalletinstructiondecision",
            name="one_company_wallet_decision_per_key",
        ),
        migrations.RemoveConstraint(
            model_name="companywalletinstructiondecision",
            name="one_company_wallet_outcome",
        ),
        migrations.RemoveConstraint(
            model_name="companywalletnomination",
            name="wallet_nomination_shared",
        ),
        migrations.RemoveIndex(
            model_name="whitelistapproval",
            name="whitelist_w_status_67131c_idx",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistapproval",
            name="one_whitelist_approval_per_company",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistapproval",
            name="whitelist_approval_registry",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistapproval",
            name="whitelist_approval_status",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="one_unresolved_whitelist_change",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="whitelist_change_chain",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="whitelist_change_addresses",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="whitelist_change_action",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="whitelist_change_removal_has_no_expiry",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="whitelist_change_authority",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistchange",
            name="whitelist_change_status",
        ),
        migrations.RemoveConstraint(
            model_name="whitelisteligibilityinvalidation",
            name="whitelist_invalidation_chain",
        ),
        migrations.RemoveConstraint(
            model_name="whitelisteligibilityinvalidation",
            name="whitelist_invalidation_wallet_scope",
        ),
        migrations.RemoveConstraint(
            model_name="whitelisteligibilityinvalidation",
            name="whitelist_invalidation_retained_cause",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistentry",
            name="whitelist_entry_wallet_or_address",
        ),
        migrations.RemoveConstraint(
            model_name="whitelistentry",
            name="whitelist_entry_unique_treasury_address",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="approval_decision",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="company",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="nomination",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="preparing_appointment",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="reviewed_by",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="submitted_by",
        ),
        migrations.RemoveField(
            model_name="companywalletinstruction",
            name="target_change",
        ),
        migrations.RemoveField(
            model_name="companywalletnomination",
            name="company",
        ),
        migrations.RemoveField(
            model_name="companywalletnomination",
            name="proof",
        ),
        migrations.RemoveField(
            model_name="companywalletnomination",
            name="submitted_by",
        ),
        migrations.RemoveField(
            model_name="whitelistapproval",
            name="company",
        ),
        migrations.RemoveField(
            model_name="whitelistapproval",
            name="entry",
        ),
        migrations.RemoveField(
            model_name="whitelistchange",
            name="eligibility_invalidation",
        ),
        migrations.RemoveField(
            model_name="whitelistchange",
            name="initiated_by",
        ),
        migrations.RemoveField(
            model_name="whitelistchange",
            name="operation",
        ),
        migrations.RemoveField(
            model_name="whitelistchange",
            name="source_instruction",
        ),
        migrations.RemoveField(
            model_name="whitelistchange",
            name="transaction",
        ),
        migrations.RemoveField(
            model_name="whitelisteligibilityinvalidation",
            name="initiated_by",
        ),
        migrations.RemoveField(
            model_name="whitelisteligibilityinvalidation",
            name="user_account",
        ),
        migrations.RemoveField(
            model_name="whitelistentry",
            name="wallet",
        ),
        migrations.DeleteModel(
            name="CompanyWalletInstructionDecision",
        ),
        migrations.DeleteModel(
            name="CompanyWalletNomination",
        ),
        migrations.DeleteModel(
            name="WhitelistApproval",
        ),
        migrations.DeleteModel(
            name="CompanyWalletInstruction",
        ),
        migrations.DeleteModel(
            name="WhitelistChange",
        ),
        migrations.DeleteModel(
            name="WhitelistEligibilityInvalidation",
        ),
        migrations.DeleteModel(
            name="WhitelistEntry",
        ),
        migrations.RunPython(remove_types_and_jobs),
    ]
