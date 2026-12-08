from django.db import migrations

TASKS = ("blockchain.tasks.check_pending_transactions",)


def remove_types_and_jobs(apps, schema_editor):
    alias = schema_editor.connection.alias
    apps.get_model("contenttypes", "ContentType").objects.using(alias).filter(app_label="blockchain").delete()
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM procrastinate_jobs WHERE status = 'todo' AND task_name = ANY(%s)", [list(TASKS)]
            )


class Migration(migrations.Migration):

    dependencies = [
        ("blockchain", "0001_initial"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("tokens", "0019_remove_chain"),
        ("whitelist", "0005_remove_whitelist"),
    ]

    operations = [
        migrations.RemoveIndex(
            model_name="blockchaintransaction",
            name="blockchain__tx_hash_7a315c_idx",
        ),
        migrations.RemoveIndex(
            model_name="blockchaintransaction",
            name="blockchain__status_096a5b_idx",
        ),
        migrations.RemoveIndex(
            model_name="blockchaintransaction",
            name="blockchain__tx_type_6dc441_idx",
        ),
        migrations.RemoveIndex(
            model_name="blockchaintransaction",
            name="blockchain__from_ad_121d3a_idx",
        ),
        migrations.RemoveIndex(
            model_name="blockchaintransaction",
            name="blockchain__to_addr_9aa631_idx",
        ),
        migrations.RemoveIndex(
            model_name="blockchaintransaction",
            name="blockchain__block_n_035750_idx",
        ),
        migrations.RemoveConstraint(
            model_name="blockchaintransaction",
            name="unique_admitted_swap_transaction",
        ),
        migrations.RemoveConstraint(
            model_name="freshsignerbootstrap",
            name="fresh_signer_manifest_digest",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingcutoverhold",
            name="unique_history_capture_hold",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingcutoverhold",
            name="history_hold_digest",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingcutoverhold",
            name="history_hold_reason",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingcutoverhold",
            name="history_hold_scope_identity",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingcutoverhold",
            name="history_hold_chain",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingcutoverhold",
            name="history_hold_sender",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistorycapture",
            name="history_capture_digest",
        ),
        migrations.RemoveIndex(
            model_name="outgoinghistoryevidence",
            name="history_observed_nonce_idx",
        ),
        migrations.RemoveIndex(
            model_name="outgoinghistoryevidence",
            name="history_observed_hash_idx",
        ),
        migrations.RemoveIndex(
            model_name="outgoinghistoryevidence",
            name="history_source_idx",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="unique_history_source_observation",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_evidence_digests",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_observed_hash",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_observed_chain",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_observed_sender",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_observed_nonce",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_valid_raw_has_identity",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_matching_terms_have_raw",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_link_has_operation",
        ),
        migrations.RemoveConstraint(
            model_name="outgoinghistoryevidence",
            name="history_unsigned_has_no_payload",
        ),
        migrations.RemoveConstraint(
            model_name="outgoingoperation",
            name="outgoing_status_has_attempt",
        ),
        migrations.RemoveConstraint(
            model_name="signedattempt",
            name="unique_outgoing_signer_nonce",
        ),
        migrations.RemoveConstraint(
            model_name="signedattempt",
            name="unique_outgoing_signed_claim",
        ),
        migrations.RemoveConstraint(
            model_name="signedattempt",
            name="outgoing_attempt_hash",
        ),
        migrations.RemoveConstraint(
            model_name="signingaccount",
            name="unique_outgoing_signer",
        ),
        migrations.RemoveConstraint(
            model_name="signingaccount",
            name="outgoing_signer_address",
        ),
        migrations.RemoveConstraint(
            model_name="signingaccount",
            name="outgoing_signer_chain",
        ),
        migrations.RemoveConstraint(
            model_name="signingaccount",
            name="outgoing_signer_admission",
        ),
        migrations.RemoveField(
            model_name="freshsignerbootstrap",
            name="signer",
        ),
        migrations.RemoveField(
            model_name="outgoingcutoverhold",
            name="capture",
        ),
        migrations.RemoveField(
            model_name="outgoinghistoryevidence",
            name="capture",
        ),
        migrations.RemoveField(
            model_name="outgoingoperation",
            name="current_attempt",
        ),
        migrations.RemoveField(
            model_name="signedattempt",
            name="operation",
        ),
        migrations.RemoveField(
            model_name="signedattempt",
            name="signer",
        ),
        migrations.DeleteModel(
            name="BlockchainTransaction",
        ),
        migrations.DeleteModel(
            name="FreshSignerBootstrap",
        ),
        migrations.DeleteModel(
            name="OutgoingCutoverHold",
        ),
        migrations.DeleteModel(
            name="OutgoingHistoryCapture",
        ),
        migrations.DeleteModel(
            name="OutgoingHistoryEvidence",
        ),
        migrations.DeleteModel(
            name="OutgoingOperation",
        ),
        migrations.DeleteModel(
            name="SignedAttempt",
        ),
        migrations.DeleteModel(
            name="SigningAccount",
        ),
        migrations.RunPython(remove_types_and_jobs),
    ]
