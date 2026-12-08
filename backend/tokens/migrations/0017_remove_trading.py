from pathlib import Path

from django.conf import settings
from django.core.management.base import CommandError
from django.db import migrations, models
from django.db.models import Q

from tokens.database_mirror_guards import _function

TOKENS = Path(__file__).resolve().parents[1]

RETAINED_RECORDS = (
    ("tokens", "TransferOrder", Q(), "order", "orders"),
    ("tokens", "OrderSubmission", Q(), "order submission", "order submissions"),
    ("tokens", "OrderActionSubmission", Q(), "order action", "order actions"),
    ("tokens", "OrderModificationLog", Q(), "order change", "order changes"),
    ("tokens", "SwapOrder", Q(), "swap", "swaps"),
    ("tokens", "SwapApprovalSubmission", Q(), "swap approval", "swap approvals"),
    ("tokens", "MintRequest", Q(), "mint request", "mint requests"),
    ("tokens", "YieldToken", Q(), "yield token", "yield tokens"),
    ("tokens", "NAVUpdate", Q(), "NAV update", "NAV updates"),
    (
        "blockchain",
        "BlockchainTransaction",
        Q(tx_type="atomic_swap") | Q(related_model="tokens.SwapOrder") | Q(outgoing_operation__isnull=False),
        "swap transaction",
        "swap transactions",
    ),
    (
        "blockchain",
        "OutgoingOperation",
        Q(operation_key__startswith="swap-execution:") | Q(operation_key__startswith="nav-update:"),
        "swap or NAV operation",
        "swap or NAV operations",
    ),
)

RETAINED = (
    "This database retains {found}. Trading and payments were removed on 8 December 2026, and this migration "
    "deletes no retained trading or payment record: the owner decides what happens to these records before it "
    "runs. Nothing was changed."
)

MODELS = (
    "mintrequest",
    "navupdate",
    "orderactionsubmission",
    "ordermodificationlog",
    "ordersubmission",
    "signingchallenge",
    "swapapprovalsubmission",
    "swaporder",
    "transferorder",
    "yieldtoken",
)

TASKS = (
    "tokens.tasks.approval_submissions.recover_swap_approval_submissions",
    "tokens.tasks.held_orders.place_held_orders",
    "tokens.tasks.mint_request.recover_mint_requests",
    "tokens.tasks.nav.check_pending_nav_updates",
    "tokens.tasks.nav.recover_nav_update",
    "tokens.tasks.signing_challenge.purge_signing_challenges",
    "tokens.tasks.swap_expiry.expire_unclaimed_matches",
    "tokens.tasks.swap_reconciler.recover_swap_execution",
    "tokens.tasks.swap_reconciler.resolve_executing_swaps",
)

GUARDS = (
    ("database_guards.sql", "tokens_guard_register_instruction"),
    ("database_guards.sql", "tokens_guard_registered_class"),
    ("database_class_lifecycle.sql", "tokens_class_deletion_reason"),
)

TRIGGERS = (
    ("protect_swap_transaction", "blockchain_blockchaintransaction"),
    ("protect_nav_operation", "blockchain_outgoingoperation"),
    ("protect_swap_outgoing", "blockchain_outgoingoperation"),
    ("signing_challenges_bind_action", "signing_challenges"),
    ("signing_challenges_bind_submission", "signing_challenges"),
    ("signing_challenges_preserve_issued_intent", "signing_challenges"),
    ("signing_challenges_wallet_is_checked", "signing_challenges"),
    ("protect_mint_request_operation", "tokens_mintrequest"),
    ("protect_nav_update", "tokens_navupdate"),
    ("tokens_order_action_guard", "tokens_orderactionsubmission"),
    ("tokens_trading_action_begin", "tokens_orderactionsubmission"),
    ("tokens_trading_action_guard", "tokens_orderactionsubmission"),
    ("tokens_trading_pending_action_token", "tokens_orderactionsubmission"),
    ("tokens_trading_log_guard", "tokens_ordermodificationlog"),
    ("tokens_order_submission_guard", "tokens_ordersubmission"),
    ("tokens_trading_pending_submission_token", "tokens_ordersubmission"),
    ("tokens_trading_submission_begin", "tokens_ordersubmission"),
    ("tokens_trading_submission_guard", "tokens_ordersubmission"),
    ("tokens_trading_issuer_guard", "tokens_sharetoken"),
    ("protect_swap_approval_submission", "tokens_swapapprovalsubmission"),
    ("hold_legacy_swap", "tokens_swaporder"),
    ("protect_swap_execution", "tokens_swaporder"),
    ("protect_swap_finalized_receipt", "tokens_swaporder"),
    ("swaps_preserve_expiry_eligibility", "tokens_swaporder"),
    ("tokens_swap_settlement_guard", "tokens_swaporder"),
    ("tokens_swaporder_buyer_wallet_id_is_derived", "tokens_swaporder"),
    ("tokens_swaporder_seller_wallet_id_is_derived", "tokens_swaporder"),
    ("tokens_trading_swap_begin", "tokens_swaporder"),
    ("tokens_trading_swap_guard", "tokens_swaporder"),
    ("tokens_order_owner_identity_guard", "tokens_transferorder"),
    ("tokens_trading_birth_complete", "tokens_transferorder"),
    ("tokens_trading_modification_complete", "tokens_transferorder"),
    ("tokens_trading_order_begin", "tokens_transferorder"),
    ("tokens_trading_order_guard", "tokens_transferorder"),
    ("protect_nav_target", "tokens_yieldtoken"),
)

FUNCTIONS = (
    "hold_legacy_swap()",
    "protect_mint_request_operation()",
    "protect_nav_operation()",
    "protect_nav_target()",
    "protect_nav_update()",
    "protect_swap_approval_submission()",
    "protect_swap_execution()",
    "protect_swap_finalized_receipt()",
    "protect_swap_outgoing()",
    "protect_swap_transaction()",
    "signing_challenges_bind_action()",
    "signing_challenges_bind_submission()",
    "signing_challenges_preserve_issued_intent()",
    "signing_challenges_wallet_is_checked()",
    "swaps_preserve_expiry_eligibility()",
    "tokens_begin_trading_admission()",
    "tokens_check_trading_birth()",
    "tokens_check_trading_modification()",
    "tokens_guard_trading_action()",
    "tokens_guard_trading_log()",
    "tokens_guard_trading_order()",
    "tokens_guard_trading_submission()",
    "tokens_guard_trading_swap()",
    "tokens_keep_trading_issuer()",
    "tokens_lock_pending_trading_token()",
    "tokens_lock_trading_admission(jsonb)",
    "tokens_modification_changes(bigint, bigint, numeric, bigint, bigint, numeric)",
    "tokens_order_action_guard()",
    "tokens_order_owner_identity_guard()",
    "tokens_order_submission_guard()",
    "tokens_swap_execution_intent(blockchain_blockchaintransaction)",
    "tokens_swap_has_current_party(tokens_swaporder)",
    "tokens_swap_settlement_guard()",
    "tokens_swaporder_buyer_wallet_id_is_derived()",
    "tokens_swaporder_seller_wallet_id_is_derived()",
    "tokens_trading_binding(jsonb)",
    "tokens_trading_command()",
    "tokens_trading_current(jsonb, timestamp with time zone)",
)

POLICY_TABLES = (
    "tokens_orderactionsubmission",
    "tokens_ordermodificationlog",
    "tokens_ordersubmission",
    "tokens_swaporder",
    "tokens_transferorder",
)


def retire_trading_guards(apps, schema_editor):
    alias = schema_editor.connection.alias
    postgresql = schema_editor.connection.vendor == "postgresql"
    if postgresql:
        with schema_editor.connection.cursor() as cursor:
            cursor.execute("SET LOCAL row_security = off")
    counted = [
        (apps.get_model(app, model).objects.using(alias).filter(scope).count(), one, many)
        for app, model, scope, one, many in RETAINED_RECORDS
    ]
    found = [f"{count} {one if count == 1 else many}" for count, one, many in counted if count]
    if found:
        listed = found[0] if len(found) == 1 else f"{', '.join(found[:-1])} and {found[-1]}"
        raise CommandError(RETAINED.format(found=listed))
    if not postgresql:
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            "SELECT quote_literal(%s), quote_literal(%s), quote_literal(%s)",
            [settings.RLS_ROLES["operator"], settings.RLS_ROLES["migrate"], settings.RLS_ROLES["app"]],
        )
        operator, migrate, app = cursor.fetchone()
        for filename, name in GUARDS:
            cursor.execute(
                _function((TOKENS / filename).read_text(), name)
                .replace("__OPERATOR__", operator)
                .replace("__MIGRATE__", migrate)
                .replace("__APP__", app)
            )
        for trigger, table in TRIGGERS:
            cursor.execute(f"DROP TRIGGER IF EXISTS {trigger} ON {table}")
        for function in FUNCTIONS:
            cursor.execute(f"DROP FUNCTION IF EXISTS public.{function}")
        for table in POLICY_TABLES:
            for command in ("read", "insert", "update", "delete"):
                cursor.execute(f"DROP POLICY IF EXISTS {table}_{command} ON {table}")


def remove_trading_types_and_jobs(apps, schema_editor):
    alias = schema_editor.connection.alias
    apps.get_model("contenttypes", "ContentType").objects.using(alias).filter(
        app_label="tokens", model__in=MODELS
    ).delete()
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM procrastinate_jobs WHERE status = 'todo' AND task_name = ANY(%s)", [list(TASKS)]
            )


class Migration(migrations.Migration):

    dependencies = [
        ("blockchain", "0001_initial"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("shared", "0002_database_guards"),
        ("tokens", "0016_remove_corrections"),
        ("users", "0003_remove_investor_eligibility"),
    ]

    operations = [
        migrations.RunPython(retire_trading_guards),
        migrations.RemoveIndex(
            model_name="mintrequest",
            name="tokens_mint_status_99ebab_idx",
        ),
        migrations.RemoveIndex(
            model_name="mintrequest",
            name="tokens_mint_deposit_d00e57_idx",
        ),
        migrations.RemoveIndex(
            model_name="mintrequest",
            name="tokens_mint_recipie_c3a7c5_idx",
        ),
        migrations.RemoveConstraint(
            model_name="navupdate",
            name="one_unresolved_nav_per_token",
        ),
        migrations.RemoveConstraint(
            model_name="navupdate",
            name="one_unresolved_nav_per_contract",
        ),
        migrations.RemoveConstraint(
            model_name="orderactionsubmission",
            name="order_action_account_key",
        ),
        migrations.RemoveConstraint(
            model_name="orderactionsubmission",
            name="order_action_valid_intent",
        ),
        migrations.RemoveConstraint(
            model_name="orderactionsubmission",
            name="order_action_outcome_shape",
        ),
        migrations.RemoveIndex(
            model_name="ordermodificationlog",
            name="tokens_orde_order_i_eb9ab0_idx",
        ),
        migrations.RemoveIndex(
            model_name="ordermodificationlog",
            name="tokens_orde_signer__b71cce_idx",
        ),
        migrations.RemoveIndex(
            model_name="ordermodificationlog",
            name="tokens_orde_field_n_b2e7f3_idx",
        ),
        migrations.RemoveConstraint(
            model_name="ordersubmission",
            name="order_submission_account_key",
        ),
        migrations.RemoveConstraint(
            model_name="ordersubmission",
            name="order_submission_valid_terms",
        ),
        migrations.RemoveConstraint(
            model_name="ordersubmission",
            name="order_submission_outcome_shape",
        ),
        migrations.RemoveConstraint(
            model_name="ordersubmission",
            name="order_submission_match_pair",
        ),
        migrations.RemoveIndex(
            model_name="signingchallenge",
            name="signing_cha_wallet__ff224b_idx",
        ),
        migrations.RemoveIndex(
            model_name="signingchallenge",
            name="signing_cha_expires_5d4df2_idx",
        ),
        migrations.RemoveConstraint(
            model_name="signingchallenge",
            name="unique_nonce_per_wallet",
        ),
        migrations.RemoveConstraint(
            model_name="signingchallenge",
            name="signing_challenge_one_intent",
        ),
        migrations.RemoveConstraint(
            model_name="signingchallenge",
            name="signing_challenge_complete_spend",
        ),
        migrations.RemoveIndex(
            model_name="swapapprovalsubmission",
            name="pending_swap_approval_recovery",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="unique_swap_approval_submission_hash",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="unique_swap_approval_submission_nonce",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="swap_approval_submission_chain_id",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="swap_approval_submission_participant",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="swap_approval_submission_hashes",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="swap_approval_submission_addresses",
        ),
        migrations.RemoveConstraint(
            model_name="swapapprovalsubmission",
            name="swap_approval_submission_receipt_present",
        ),
        migrations.RemoveIndex(
            model_name="swaporder",
            name="tokens_swap_status_3b2095_idx",
        ),
        migrations.RemoveIndex(
            model_name="swaporder",
            name="tokens_swap_seller__d9b2e1_idx",
        ),
        migrations.RemoveIndex(
            model_name="swaporder",
            name="tokens_swap_buyer_a_67185b_idx",
        ),
        migrations.RemoveIndex(
            model_name="swaporder",
            name="tokens_swap_expires_5642fe_idx",
        ),
        migrations.RemoveIndex(
            model_name="swaporder",
            name="tokens_swap_share_t_a18876_idx",
        ),
        migrations.RemoveConstraint(
            model_name="swaporder",
            name="unique_swap_nonce",
        ),
        migrations.RemoveConstraint(
            model_name="swaporder",
            name="swap_order_positive_shares",
        ),
        migrations.RemoveConstraint(
            model_name="swaporder",
            name="swap_order_positive_payment",
        ),
        migrations.RemoveConstraint(
            model_name="swaporder",
            name="swap_order_known_status",
        ),
        migrations.RemoveConstraint(
            model_name="swaporder",
            name="swap_order_settlement_context_present",
        ),
        migrations.RemoveIndex(
            model_name="transferorder",
            name="tokens_tran_token_i_2d56dc_idx",
        ),
        migrations.RemoveIndex(
            model_name="transferorder",
            name="tokens_tran_wallet__ea7fe6_idx",
        ),
        migrations.RemoveIndex(
            model_name="transferorder",
            name="tokens_tran_order_t_944477_idx",
        ),
        migrations.RemoveConstraint(
            model_name="transferorder",
            name="transfer_order_positive_quantity",
        ),
        migrations.RemoveConstraint(
            model_name="transferorder",
            name="transfer_order_positive_price",
        ),
        migrations.RemoveConstraint(
            model_name="transferorder",
            name="transfer_order_filled_bounds",
        ),
        migrations.RemoveConstraint(
            model_name="transferorder",
            name="transfer_order_minimum_bounds",
        ),
        migrations.RemoveConstraint(
            model_name="transferorder",
            name="transfer_order_known_status",
        ),
        migrations.RemoveConstraint(
            model_name="transferorder",
            name="transfer_order_known_type",
        ),
        migrations.AlterField(
            model_name="registerinstruction",
            name="kind",
            field=models.CharField(choices=[("issue", "Issue")], max_length=16),
        ),
        migrations.RemoveField(
            model_name="navupdate",
            name="operation",
        ),
        migrations.RemoveField(
            model_name="navupdate",
            name="transaction",
        ),
        migrations.RemoveField(
            model_name="navupdate",
            name="updated_by",
        ),
        migrations.RemoveField(
            model_name="navupdate",
            name="yield_token",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="executed_by",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="executed_challenge",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="initiated_by",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="order",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="owner_account",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="token",
        ),
        migrations.RemoveField(
            model_name="orderactionsubmission",
            name="wallet",
        ),
        migrations.RemoveField(
            model_name="ordermodificationlog",
            name="challenge",
        ),
        migrations.RemoveField(
            model_name="ordermodificationlog",
            name="order",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="executed_challenge",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="initial_counter_order",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="initial_swap",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="initiated_by",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="order",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="owner_account",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="token",
        ),
        migrations.RemoveField(
            model_name="ordersubmission",
            name="wallet",
        ),
        migrations.RemoveField(
            model_name="signingchallenge",
            name="action",
        ),
        migrations.RemoveField(
            model_name="signingchallenge",
            name="order",
        ),
        migrations.RemoveField(
            model_name="signingchallenge",
            name="submission",
        ),
        migrations.RemoveField(
            model_name="signingchallenge",
            name="wallet",
        ),
        migrations.RemoveField(
            model_name="swapapprovalsubmission",
            name="swap",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="buy_order",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="buyer_wallet",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="payment_asset",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="sell_order",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="seller_wallet",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="share_token",
        ),
        migrations.RemoveField(
            model_name="swaporder",
            name="transaction",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="creation_submission",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="last_modification_action",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="matched_order",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="owner_account",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="payment_asset",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="token",
        ),
        migrations.RemoveField(
            model_name="transferorder",
            name="wallet",
        ),
        migrations.DeleteModel(
            name="MintRequest",
        ),
        migrations.DeleteModel(
            name="NAVUpdate",
        ),
        migrations.DeleteModel(
            name="YieldToken",
        ),
        migrations.DeleteModel(
            name="OrderModificationLog",
        ),
        migrations.DeleteModel(
            name="SigningChallenge",
        ),
        migrations.DeleteModel(
            name="SwapApprovalSubmission",
        ),
        migrations.DeleteModel(
            name="SwapOrder",
        ),
        migrations.DeleteModel(
            name="OrderSubmission",
        ),
        migrations.DeleteModel(
            name="OrderActionSubmission",
        ),
        migrations.DeleteModel(
            name="TransferOrder",
        ),
        migrations.RunPython(remove_trading_types_and_jobs),
    ]
