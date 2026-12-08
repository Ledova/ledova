from pathlib import Path

from django.conf import settings
from django.core.management.base import CommandError
from django.db import migrations
from django.db.models import Q

from companies.disposal_guards import install as install_disposal
from shared.db.policy_sql import install as install_policies
from tokens import database_class_lifecycle
from tokens.database_mirror_guards import _function
from tokens.database_mirror_guards import install as install_mirror

BACKEND = Path(__file__).resolve().parents[2]

CHAIN_DETAILS = (
    ~Q(status="draft")
    | Q(contract_address__isnull=False)
    | Q(chain__isnull=False)
    | Q(deployment_id__isnull=False)
    | Q(deployment_transaction__isnull=False)
    | Q(deployment_tx_hash__isnull=False)
    | Q(deployed_at__isnull=False)
    | Q(former_holders_folded_at__isnull=False)
    | Q(former_holders_block__isnull=False)
)

RETAINED_RECORDS = (
    ("wallets", "Wallet", Q(), "wallet", "wallets"),
    ("wallets", "Transaction", Q(), "wallet transaction", "wallet transactions"),
    ("wallets", "WalletSubmission", Q(), "wallet submission", "wallet submissions"),
    ("wallets", "BitcoinSubmission", Q(), "Bitcoin submission", "Bitcoin submissions"),
    ("wallets", "BitcoinSubmissionInput", Q(), "Bitcoin submission input", "Bitcoin submission inputs"),
    ("wallets", "WalletChainWatch", Q(), "wallet chain watch", "wallet chain watches"),
    ("wallets", "WalletChainObservation", Q(), "wallet chain observation", "wallet chain observations"),
    ("wallets", "WalletPossessionProof", Q(), "wallet possession proof", "wallet possession proofs"),
    ("whitelist", "WhitelistEntry", Q(), "whitelist entry", "whitelist entries"),
    ("whitelist", "WhitelistChange", Q(), "whitelist change", "whitelist changes"),
    ("whitelist", "WhitelistApproval", Q(), "whitelist approval", "whitelist approvals"),
    ("whitelist", "WhitelistEligibilityInvalidation", Q(), "whitelist invalidation", "whitelist invalidations"),
    ("whitelist", "CompanyWalletNomination", Q(), "company wallet nomination", "company wallet nominations"),
    ("whitelist", "CompanyWalletInstruction", Q(), "company wallet instruction", "company wallet instructions"),
    (
        "whitelist",
        "CompanyWalletInstructionDecision",
        Q(),
        "company wallet decision",
        "company wallet decisions",
    ),
    ("blockchain", "BlockchainTransaction", Q(), "chain transaction", "chain transactions"),
    ("blockchain", "OutgoingOperation", Q(), "outgoing chain operation", "outgoing chain operations"),
    ("blockchain", "SignedAttempt", Q(), "signed attempt", "signed attempts"),
    ("blockchain", "SigningAccount", Q(), "signing account", "signing accounts"),
    ("blockchain", "FreshSignerBootstrap", Q(), "signer bootstrap", "signer bootstraps"),
    ("blockchain", "OutgoingCutoverHold", Q(), "cutover hold", "cutover holds"),
    ("blockchain", "OutgoingHistoryCapture", Q(), "outgoing history capture", "outgoing history captures"),
    (
        "blockchain",
        "OutgoingHistoryEvidence",
        Q(),
        "outgoing history evidence record",
        "outgoing history evidence records",
    ),
    ("compliance", "ComplianceAlert", Q(), "compliance alert", "compliance alerts"),
    ("compliance", "AlertChecklistItem", Q(), "alert checklist item", "alert checklist items"),
    ("tokens", "ShareToken", CHAIN_DETAILS, "share class with chain details", "share classes with chain details"),
    ("tokens", "TokenDeployment", Q(), "class deployment", "class deployments"),
    ("tokens", "ShareIssuanceRequest", Q(), "issuance request", "issuance requests"),
    ("tokens", "ShareIssuanceExecution", Q(), "issuance execution", "issuance executions"),
    ("tokens", "ShareIssuance", Q(), "chain issuance", "chain issuances"),
    ("tokens", "CapitalIncreaseRequest", Q(), "capital increase request", "capital increase requests"),
    ("tokens", "CapitalIncreaseExecution", Q(), "capital increase execution", "capital increase executions"),
    ("tokens", "PauseChange", Q(), "pause change", "pause changes"),
    ("tokens", "RegisterDeployment", Q(), "register deployment", "register deployments"),
    ("tokens", "RegisterDeploymentDecision", Q(), "deployment decision", "deployment decisions"),
    ("tokens", "RegisterInstruction", Q(), "issue instruction", "issue instructions"),
    ("tokens", "RegisterInstructionDecision", Q(), "issue decision", "issue decisions"),
    ("tokens", "RegisterCapitalIncrease", Q(), "capital increase proposal", "capital increase proposals"),
    ("tokens", "RegisterCapitalIncreaseDecision", Q(), "capital increase decision", "capital increase decisions"),
    ("tokens", "RegisterPauseChange", Q(), "pause proposal", "pause proposals"),
    ("tokens", "RegisterPauseChangeDecision", Q(), "pause decision", "pause decisions"),
    ("tokens", "RegisterOpening", Q(), "chain register opening", "chain register openings"),
    ("tokens", "RegisterOpeningDecision", Q(), "chain opening decision", "chain opening decisions"),
    ("tokens", "RegisterWalletLink", Q(), "member wallet link", "member wallet links"),
    ("tokens", "RegisterWalletLinkDecision", Q(), "wallet link decision", "wallet link decisions"),
    ("tokens", "RegisterMemberWallet", Q(), "member wallet", "member wallets"),
    ("tokens", "RegisterReconciliation", Q(), "register reconciliation", "register reconciliations"),
    ("tokens", "RegisterAcknowledgement", Q(), "reconciliation acknowledgement", "reconciliation acknowledgements"),
    ("tokens", "FormerHolder", Q(), "chain former holder", "chain former holders"),
)

RETAINED = (
    "This database retains {found}. Wallets and the chain were removed on 8 December 2026, and this migration "
    "deletes no retained wallet or chain record: the owner decides what happens to these records before it runs. "
    "Nothing was changed."
)

REMOVED_TABLES = (
    "asset_chain_deployments",
    "asset_snapshots",
    "assets_asset",
    "assets_exchangerate",
    "blockchain_blockchaintransaction",
    "blockchain_freshsignerbootstrap",
    "blockchain_outgoingcutoverhold",
    "blockchain_outgoinghistorycapture",
    "blockchain_outgoinghistoryevidence",
    "blockchain_outgoingoperation",
    "blockchain_signedattempt",
    "blockchain_signingaccount",
    "compliance_alertchecklistitem",
    "compliance_alertprocedurestep",
    "compliance_alertproceduretemplate",
    "compliance_compliancealert",
    "compliance_monitoringrule",
    "holdings",
    "portfolios",
    "portfolios_wallets",
    "tokens_capitalincreaseexecution",
    "tokens_capitalincreaserequest",
    "tokens_formerholder",
    "tokens_pausechange",
    "tokens_registeracknowledgement",
    "tokens_registercapitalincrease",
    "tokens_registercapitalincreasedecision",
    "tokens_registerdeployment",
    "tokens_registerdeploymentdecision",
    "tokens_registerinstruction",
    "tokens_registerinstructiondecision",
    "tokens_registermemberwallet",
    "tokens_registeropening",
    "tokens_registeropeningdecision",
    "tokens_registerpausechange",
    "tokens_registerpausechangedecision",
    "tokens_registerreconciliation",
    "tokens_registerwalletlink",
    "tokens_registerwalletlinkdecision",
    "tokens_shareissuance",
    "tokens_shareissuanceexecution",
    "tokens_shareissuancerequest",
    "tokens_tokendeployment",
    "transactions",
    "wallets",
    "wallets_bitcoinsubmission",
    "wallets_bitcoinsubmissioninput",
    "wallets_walletchainobservation",
    "wallets_walletchainwatch",
    "wallets_walletpossessionproof",
    "wallets_walletsubmission",
    "whitelist_companywalletinstruction",
    "whitelist_companywalletinstructiondecision",
    "whitelist_companywalletnomination",
    "whitelist_whitelistapproval",
    "whitelist_whitelistchange",
    "whitelist_whitelisteligibilityinvalidation",
    "whitelist_whitelistentry",
)

GUARDS = (
    ("companies/database_guards.sql", "companies_guard_administration"),
    ("tokens/database_guards.sql", "tokens_register_transfer_ready"),
    ("tokens/database_guards.sql", "tokens_register_transfer_decision_digest"),
    ("tokens/database_guards.sql", "tokens_guard_transfer_register_entry"),
    ("tokens/database_guards.sql", "tokens_record_member_cessations"),
    ("tokens/database_award_guards.sql", "tokens_employee_award_class_ready"),
    ("tokens/database_award_guards.sql", "tokens_guard_employee_award"),
    ("tokens/database_award_guards.sql", "tokens_register_grant_ready"),
    ("tokens/database_allotment_guards.sql", "tokens_register_allotment_ready"),
    ("tokens/database_allotment_guards.sql", "tokens_register_allotment_decision_digest"),
    ("tokens/database_allotment_guards.sql", "tokens_guard_grant_register_entry"),
    ("tokens/database_allotment_guards.sql", "tokens_register_grant_decision_digest"),
)

TRIGGERS = (
    ("protect_capital_token", "tokens_sharetoken"),
    ("protect_issuance_token", "tokens_sharetoken"),
    ("protect_token_deployment_identity", "tokens_sharetoken"),
    ("tokens_pause_projection", "tokens_sharetoken"),
    ("tokens_company_issue_entry", "tokens_registerentry"),
)

FUNCTIONS = (
    "app_company_discovery_ids",
    "app_principal_account_ids",
    "blockchain_guard_fresh_bootstrap",
    "blockchain_guard_outgoing_identity",
    "blockchain_guard_outgoing_inventory",
    "blockchain_guard_signer_admission",
    "protect_capital_execution",
    "protect_capital_request",
    "protect_capital_token",
    "protect_issuance_execution",
    "protect_issuance_projection",
    "protect_issuance_request",
    "protect_issuance_token",
    "protect_pause_change",
    "protect_pause_operation",
    "protect_swap_approval",
    "protect_token_deployment",
    "protect_token_deployment_identity",
    "protect_whitelist_change",
    "tokens_capitalincreaserequest_company_id_is_derived",
    "tokens_check_company_capital_decision",
    "tokens_check_company_capital_execution",
    "tokens_check_company_capital_preparation",
    "tokens_check_company_capital_request",
    "tokens_check_company_capital_signature",
    "tokens_check_company_issue_decision",
    "tokens_check_company_issue_execution",
    "tokens_check_company_issue_preparation",
    "tokens_check_company_issue_request",
    "tokens_check_company_issue_signature",
    "tokens_check_company_pause_decision",
    "tokens_check_company_pause_execution",
    "tokens_check_company_pause_preparation",
    "tokens_check_company_pause_signature",
    "tokens_check_deployment_signature",
    "tokens_check_register_deployment_decision",
    "tokens_check_register_deployment_preparation",
    "tokens_check_register_link_decision",
    "tokens_check_register_opening_decision",
    "tokens_formerholder_owner_id_is_derived",
    "tokens_guard_company_capital",
    "tokens_guard_company_capital_decision",
    "tokens_guard_company_capital_execution",
    "tokens_guard_company_capital_request",
    "tokens_guard_company_issue",
    "tokens_guard_company_issue_decision",
    "tokens_guard_company_issue_entry",
    "tokens_guard_company_issue_execution",
    "tokens_guard_company_pause",
    "tokens_guard_company_pause_decision",
    "tokens_guard_company_pause_execution",
    "tokens_guard_issuance_finalized_receipt",
    "tokens_guard_issuance_review",
    "tokens_guard_pause_projection",
    "tokens_guard_register_acknowledgement",
    "tokens_guard_register_deployment",
    "tokens_guard_register_deployment_decision",
    "tokens_guard_register_instruction",
    "tokens_guard_register_link_decision",
    "tokens_guard_register_member_wallet",
    "tokens_guard_register_opening",
    "tokens_guard_register_opening_decision",
    "tokens_guard_register_opening_history",
    "tokens_guard_register_opening_mapping_values",
    "tokens_guard_register_reconciliation",
    "tokens_guard_register_wallet_link",
    "tokens_mirror_opening_clear",
    "tokens_register_capital_approval",
    "tokens_register_capital_approved",
    "tokens_register_capital_decision_digest",
    "tokens_register_capital_ready",
    "tokens_register_capital_source_current",
    "tokens_register_deployment_approval",
    "tokens_register_deployment_approved",
    "tokens_register_deployment_decision_digest",
    "tokens_register_deployment_ready",
    "tokens_register_deployment_source_current",
    "tokens_register_issue_approval",
    "tokens_register_issue_approved",
    "tokens_register_issue_decision_digest",
    "tokens_register_issue_ready",
    "tokens_register_issue_reserved",
    "tokens_register_issue_source_current",
    "tokens_register_link_approved",
    "tokens_register_link_decision_digest",
    "tokens_register_opening_approved",
    "tokens_register_opening_decision_digest",
    "tokens_register_pause_approval",
    "tokens_register_pause_approved",
    "tokens_register_pause_decision_digest",
    "tokens_register_pause_ready",
    "tokens_register_pause_source_current",
    "tokens_register_pause_source_lapsed",
    "tokens_shareissuancerequest_company_id_is_derived",
    "transactions_user_account_is_derived",
    "users_participant_current",
    "wallets_check_possession_proof",
    "wallets_guard_bitcoin_identity",
    "wallets_guard_bitcoin_input",
    "wallets_guard_bitcoin_submission",
    "wallets_guard_chain_observation",
    "wallets_guard_chain_watch",
    "wallets_guard_possession_proof",
    "wallets_guard_submission",
    "wallets_guard_submitted_identity",
    "wallets_possession_proof_current",
    "wallets_require_bitcoin_inputs",
    "whitelist_begin_eligibility_invalidation",
    "whitelist_check_company_signature",
    "whitelist_check_company_wallet_decision",
    "whitelist_check_company_wallet_preparation",
    "whitelist_check_wallet_invalidation",
    "whitelist_check_wallet_nomination",
    "whitelist_company_wallet_approval",
    "whitelist_company_wallet_approved",
    "whitelist_company_wallet_decision_digest",
    "whitelist_company_wallet_ready",
    "whitelist_company_wallet_source_current",
    "whitelist_eligibility_invalidation_cause",
    "whitelist_eligibility_invalidation_facts",
    "whitelist_guard_company_change",
    "whitelist_guard_company_wallet_decision",
    "whitelist_guard_company_wallet_instruction",
    "whitelist_guard_eligibility_invalidation",
    "whitelist_guard_invalidation_change",
    "whitelist_guard_wallet_nomination",
    "whitelist_invalidation_actor_permission",
    "whitelist_lock_eligibility_invalidation",
    "whitelist_wallet_nomination_current",
)


def retire_chain_guards(apps, schema_editor):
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
            "SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename = ANY(%s)",
            [list(REMOVED_TABLES)],
        )
        for policy, table in cursor.fetchall():
            cursor.execute(f"DROP POLICY {policy} ON {table}")
    install_policies(schema_editor)
    install_disposal(apps, schema_editor)
    install_mirror(apps, schema_editor)
    database_class_lifecycle.install(apps, schema_editor)
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            "SELECT quote_literal(%s), quote_literal(%s), quote_literal(%s)",
            [settings.RLS_ROLES["operator"], settings.RLS_ROLES["migrate"], settings.RLS_ROLES["app"]],
        )
        operator, migrate, app = cursor.fetchone()
        for filename, name in GUARDS:
            statement = _function((BACKEND / filename).read_text(), name)
            for marker, role in (
                ("@OPERATOR_ROLE@", operator),
                ("@MIGRATE_ROLE@", migrate),
                ("__OPERATOR__", operator),
                ("__MIGRATE__", migrate),
                ("__APP__", app),
            ):
                statement = statement.replace(marker, role)
            cursor.execute(statement)
        for trigger, table in TRIGGERS:
            cursor.execute(f"DROP TRIGGER IF EXISTS {trigger} ON {table}")
        cursor.execute(
            "SELECT trigger.tgname, trigger.tgrelid::regclass::text FROM pg_trigger trigger "
            "WHERE NOT trigger.tgisinternal AND trigger.tgrelid::regclass::text = ANY(%s)",
            [list(REMOVED_TABLES)],
        )
        for trigger, table in cursor.fetchall():
            cursor.execute(f"DROP TRIGGER {trigger} ON {table}")
        cursor.execute(
            "SELECT oid::regprocedure::text FROM pg_proc "
            "WHERE pronamespace = 'public'::regnamespace AND proname = ANY(%s)",
            [list(FUNCTIONS)],
        )
        for function in cursor.fetchall():
            cursor.execute(f"DROP FUNCTION {function[0]}")


class Migration(migrations.Migration):

    dependencies = [
        ("assets", "0002_remove_nav_and_par_prices"),
        ("authentication", "0002_terms_acceptance"),
        ("blockchain", "0001_initial"),
        ("companies", "0018_terms_2026_11_22"),
        ("compliance", "0002_remove_identity_screening"),
        ("documents", "0002_remove_documents"),
        ("feature_flags", "0002_remove_feature_flags"),
        ("operators", "0003_remove_settlement"),
        ("portfolios", "0001_initial"),
        ("shared", "0003_remove_country"),
        ("shareholders", "0003_remove_publication_jobs"),
        ("tokens", "0017_remove_trading"),
        ("users", "0007_remove_account_profile_details"),
        ("wallets", "0001_initial"),
        ("whitelist", "0004_remove_identity_facts"),
    ]

    operations = [migrations.RunPython(retire_chain_guards)]
