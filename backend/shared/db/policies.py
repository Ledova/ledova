from typing import NamedTuple


class MissingOwnerColumns(NamedTuple):
    columns: tuple[str, ...]
    reason: str


PRINCIPAL = "NULLIF(current_setting('app.user_id', true), '')::bigint"
ADMITTED = f"{PRINCIPAL} IS NOT NULL"

PRINCIPAL_PROFILES = "app_principal_profile_ids"
VISIBLE_COMPANIES = "app_visible_company_ids"
MANAGEABLE_COMPANIES = "app_manageable_company_ids"
ADMINISTRABLE_COMPANIES = "app_company_administration_ids"

HELPERS = {
    PRINCIPAL_PROFILES: f"SELECT uuid FROM users_userprofile WHERE user_id = {PRINCIPAL}",
    VISIBLE_COMPANIES: f"SELECT uuid FROM companies_company WHERE owner_id = {PRINCIPAL}",
    MANAGEABLE_COMPANIES: f"SELECT uuid FROM companies_company WHERE owner_id = {PRINCIPAL}",
    ADMINISTRABLE_COMPANIES: f"""
        SELECT issuer.uuid FROM companies_company issuer
        JOIN authentication_customuser actor ON actor.id = {PRINCIPAL}
        WHERE actor.is_active AND actor.is_email_verified AND (
            (issuer.owner_id = actor.id AND issuer.status = 'draft'
                AND NOT EXISTS (SELECT 1 FROM companies_companylegacyownersource source
                    WHERE source.company_id = issuer.uuid)
                AND NOT EXISTS (SELECT 1 FROM companies_companyappointment root
                    WHERE root.company_id = issuer.uuid AND root.request_id IS NOT NULL))
            OR EXISTS (SELECT 1 FROM companies_companyappointment appointment
                JOIN users_userprofile profile ON profile.uuid = appointment.appointee_profile_id
                WHERE appointment.company_id = issuer.uuid AND appointment.appointee_id = actor.id
                    AND profile.user_id = actor.id AND appointment.capabilities @> '["admin"]'::jsonb
                    AND (appointment.expires_at IS NULL OR appointment.expires_at > clock_timestamp())
                    AND NOT EXISTS (SELECT 1 FROM companies_companyappointmentrevocation revoked
                        WHERE revoked.appointment_id = appointment.uuid)))
    """,
}

IDENTICAL_TODAY = (VISIBLE_COMPANIES, MANAGEABLE_COMPANIES)

BYPASSES_THE_POLICIES = (
    PRINCIPAL_PROFILES,
    ADMINISTRABLE_COMPANIES,
    VISIBLE_COMPANIES,
    MANAGEABLE_COMPANIES,
)

OWNS_THE_ACCOUNT = f"user_profile_id IN (SELECT {PRINCIPAL_PROFILES}())"

LEAF_TABLES = ("companies_company",)


def _owned_through_the_profile(table):
    return f"{table}.user_profile_id IN (SELECT {PRINCIPAL_PROFILES}())"


def _company(column, helper):
    return f"{column} IN (SELECT {helper}())"


POLICIES = {
    "companies_company": (f"uuid IN (SELECT {ADMINISTRABLE_COMPANIES}())", "false"),
    "users_userprofile": (f"user_id = {PRINCIPAL}", f"user_id = {PRINCIPAL}"),
    "users_device_token": (f"user_id = {PRINCIPAL}", f"user_id = {PRINCIPAL}"),
    "notifications": (f"user_id = {PRINCIPAL}", f"user_id = {PRINCIPAL}"),
    "users_financialprofile": (
        _owned_through_the_profile("users_financialprofile"),
        _owned_through_the_profile("users_financialprofile"),
    ),
    "users_userpreferences": (
        _owned_through_the_profile("users_userpreferences"),
        _owned_through_the_profile("users_userpreferences"),
    ),
    "customer_accounts_account": (OWNS_THE_ACCOUNT, OWNS_THE_ACCOUNT),
    "companies_companyauthorityrequest": (f"requester_id = {PRINCIPAL}", "false"),
    "companies_companyappointment": (f"appointee_id = {PRINCIPAL}", "false"),
    "companies_companyteaminvitation": (f"inviter_id = {PRINCIPAL}", "false"),
    "companies_companylegacyownersource": ("false", "false"),
    "companies_companyappointmentrevocation": (
        "appointment_id IN (SELECT uuid FROM companies_companyappointment)",
        "false",
    ),
    "companies_companyauthorityrequestwithdrawal": (
        f"request_id IN (SELECT uuid FROM companies_companyauthorityrequest WHERE requester_id = {PRINCIPAL})",
        "false",
    ),
    "tokens_sharetoken": (_company("company_id", VISIBLE_COMPANIES), _company("company_id", MANAGEABLE_COMPANIES)),
    "tokens_registercorrection": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_registermember": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_shareregister": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_registerentry": ("register_id IN (SELECT uuid FROM tokens_shareregister)", "false"),
    "tokens_registerposition": ("register_id IN (SELECT uuid FROM tokens_shareregister)", "false"),
    "tokens_registerimport": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_registermemberparticulars": ("member_id IN (SELECT uuid FROM tokens_registermember)", "false"),
    "tokens_registergrant": (f"award_id IS NULL AND {_company('company_id', VISIBLE_COMPANIES)}", "false"),
    "tokens_registertransfer": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_registermembercessation": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_registerparticularschange": (_company("company_id", VISIBLE_COMPANIES), "false"),
    "tokens_importedformermember": ("token_id IN (SELECT token_id FROM tokens_shareregister)", "false"),
}

LOCKING_IS_READING = (
    "PostgreSQL applies the UPDATE policy's USING to SELECT ... FOR UPDATE, so a row the read policy admits "
    "and the update policy does not can be read and never locked - and select_for_update().get() turns that "
    "into DoesNotExist rather than a refusal. So the UPDATE policy's USING is exactly the read scope and all "
    "the narrowing lives in its WITH CHECK, while INSERT's WITH CHECK and DELETE's USING stay on the write term. "
    "Measured by Omarch 5 on a scratch table: it is the only arrangement that both locks the row and refuses "
    "the write."
)

READS_WIDER_THAN_OWNERSHIP = {
    "Current personal company administration": (
        "companies/querysets/company.py administrable_by; companies/services/administration.py company_contact",
        "The principal-bound definer returns only company UUIDs for current personal admin appointments or genuine "
        "unrooted owner drafts. It sees retained initial and legacy roots regardless of their RLS visibility. Basic "
        "responses expose only the existing contact name and email, without admitting raw profiles or accounts.",
    ),
}

AWAITING_R0: dict[str, MissingOwnerColumns] = {}

AWAITING_RLS = {}

FRAMEWORK = {
    "authentication_customuser": "The user table itself. A principal is a row here, so scoping it by the "
    "principal would make authentication depend on the answer it is trying to produce.",
    "django_session": "Session rows keyed by a cookie rather than a user and loaded lazily inside a view. The admin "
    "reads and writes them on the operator connection; the LoginView and LogoutView of rest_framework.urls, at "
    "api-auth/, write and delete them on the app connection before any principal exists. API views authenticate "
    "by token and never load them.",
    "token_blacklist_outstandingtoken": "Issued refresh tokens, read during authentication, before a "
    "principal exists.",
    "token_blacklist_blacklistedtoken": "Revoked refresh tokens, read during authentication for the same reason.",
    "procrastinate_jobs": "The worker queue. The worker uses procrastinate's own operator-alias connection, and "
    "staff read it in admin on the operator connection. Producers enqueue through shared/tasks/queue.py defer "
    "on their current or captured Django alias: transactional producers share that transaction, while deliberate "
    "on_commit callbacks enqueue after its commit using the captured alias. Company commands defer "
    "on the operator connection; producers acting for a user defer on the app connection.",
    "procrastinate_events": "Worker job history, inserted by procrastinate's triggers on procrastinate_jobs as "
    "whichever role changes the job, so the app role writes it whenever it defers.",
}

OPERATOR_ONLY = {
    "companies_companydisposal": "Deletion receipts for a company, one of its share classes, a pending proposal, "
    "an unaccepted invitation, a shareholder document, a person without shares or a register entry. The company's "
    "own delete commands write them on the operator connection, and their trigger admits a company receipt only for "
    "a current administrator or a draft company's owner, a class, proposal, document or entry receipt only for a "
    "current preparer, an invitation receipt only for a current administrator, and a person receipt for a current "
    "preparer, or an administrator when it removes access, in the same transaction; the app role has no grants. An "
    "exact transaction-bound manifest admits that delete's rows only, and an entry receipt lets the register's own "
    "triggers re-link its later entries and recompute its holdings, never ordinary history edits.",
    "tokens_registerpersonregistration": "Append-only company-person registration provenance, with no share effect. "
    "Exact-company reader and prepare commands retain current personal authority, actor and initial particulars; "
    "the app role receives no direct table grant.",
    "tokens_registermemberdocument": "Company-private shareholder and share-class document links. Current "
    "exact-company register readers list and download them through register_member_document views on the operator "
    "connection. Bounded prepare commands add links, applied register imports create theirs, and the bounded "
    "document delete command removes one under a document receipt; neither public nor member projections expose "
    "the files.",
    "tokens_classdetailsrevision": "Append-only class-detail changes, generated atomically by the database with "
    "exact before and after values, personal actor, appointment and timestamp. Permitted company-pack exports "
    "read them on the operator connection; the app role has no direct table grant.",
    "tokens_classrightsrevision": "Append-only company-supplied class-rights descriptions. Current exact-company "
    "register readers read them through the class-rights action and permitted company-pack exports; the bounded "
    "producer requires a current personal ADMIN appointment and retains actor, time, exact revision history and "
    "linked class-document snapshots. Private downloads require an exact readable class and retained revision link. "
    "They are not included in member projections.",
    "auth_group": "Django's own permission grouping.",
    "auth_permission": "Django's own permission rows, one per model and action.",
    "django_admin_log": "The admin's audit trail, written and read on the operator connection only.",
    "django_content_type": "Django's model registry.",
    "procrastinate_periodic_defers": "Worker schedule bookkeeping, with no tenant in it at all.",
    "procrastinate_workers": "Worker registration rows, one per running worker process.",
    "auth_group_permissions": "Django's own permission plumbing, joining a group to a permission.",
    "authentication_customuser_groups": "Django's own permission plumbing, joining a user to a group.",
    "authentication_customuser_user_permissions": "Django's own permission plumbing, per-user grants.",
    "authentication_termsacceptance": "Immutable versioned account Terms receipts, written only by the own-profile "
    "acceptance command and read only in that account's profile projection on the operator connection. The app "
    "role has no grants, and forced row-level security admits no direct rows.",
    "companies_companysignuptermsacceptance": "Immutable current signup Terms receipts bound to one company, "
    "appointment and appointee. The bounded acceptance command writes them on the operator connection, and own "
    "appointment serialization reads only that appointee's exact receipt on that connection. The app role has "
    "no grants and forced row-level security admits no direct rows.",
    "companies_companyactivation": "Retained company activation receipts from before activation was removed, one "
    "per company, each binding the administrator, their appointment and the declaration. "
    "Nothing writes new receipts; only the admin reads them on the operator connection. The app role has no grants "
    "and forced row-level security admits no direct rows.",
    "tokens_memberinvitation": "Immutable intended-recipient company member invitations issued by current "
    "ADMIN appointments.",
    "tokens_memberassociation": "Exact signed-in user/account member associations served only through "
    "bounded own or company projections.",
    "tokens_memberassociationrevocation": "Append-only exact company administration ending member access "
    "without deleting attribution.",
    "tokens_registeragreement": "Retained private external agreements served through current exact-company "
    "register appointments and the staff company pack, CompanyPackAdmin.produce.",
    "tokens_registercontribution": "Immutable company-recorded AUD receipts served through current "
    "exact-company register appointments and the staff company pack; the stored register reads them only to "
    "confirm each allotment's amount paid.",
    "tokens_registerallotment": "Exact fully paid external allotments, served through current exact-company "
    "register appointments and the staff company pack. Applying one records its shares in the register and, for a "
    "new member, copies its name and address into the member's particulars; of the rows themselves, only the "
    "consideration, as each member's amount paid and as the amount paid on its issue's certificate and notice row, "
    "and the event date reach the wider register outputs.",
    "tokens_registerallotmentdecision": "Append-only attributable company allotment decisions "
    "reached through their private parent.",
    "tokens_registeraward": "Immutable private company employee awards, carrying the recipient's name and address "
    "and the agreement file, written only by tokens/services/register_awards.py record_award. Current "
    "exact-company register appointments read them; the recipient's current own member association reads its own "
    "award terms and quantities, and an award-only member's recorded identity, through "
    "tokens/services/member_access.py own_record; and permitted staff copy them into a company pack through "
    "CompanyPackAdmin.produce. All of it runs on the operator connection.",
    "tokens_registerawardend": "Append-only company entitlement endings and private evidence, written only by "
    "record_award_end under an exact company appointment. Current exact-company register appointments read them; "
    "the recipient's current own member association reads its own endings, without the evidence, through "
    "own_record; and permitted staff copy them into a company pack through CompanyPackAdmin.produce. All of it "
    "runs on the operator connection.",
    "tokens_registerawardvestingreversal": "Append-only referenced vesting reversals and private evidence, written "
    "only by record_award_vesting_reversal under an exact company appointment, and read like the award endings.",
    "tokens_registerawardvesting": "Append-only company-confirmed vesting facts and private evidence, written only "
    "by record_award_vesting. Current exact-company register appointments read them; the recipient's current own "
    "member association reads its own vesting shares and dates, without the evidence, through own_record; and "
    "permitted staff copy them into a company pack through CompanyPackAdmin.produce. All of it runs on the "
    "operator connection.",
    "tokens_registertransferdecision": "Append-only company decisions of exact non-paid direct register transfers, "
    "bound to current company appointments and read through their company-scoped transfer.",
    "tokens_registergrantdecision": "Append-only company decisions of non-paid register grants, bound to current "
    "company appointments and exact immutable commands, read through their company-scoped grant.",
    "tokens_registerevidence": "Immutable company-provided register evidence uploads, written only by "
    "tokens/services/register_evidence.py retain_register_evidence in the bounded register command on the operator "
    "connection. Class-document uploads require ADMIN; other kinds require preparation authority. "
    "The upload route returns only the uploader's own row; company-private shareholder and class attachments list "
    "their retained metadata and download through their exact record links. The "
    "uploader's own prepare commands accept them through own_evidence_bytes, and grant preparation also accepts "
    "an award's retained agreement evidence. Action-specific proposals, agreements, receipts, awards, vestings, "
    "endings and reversals keep their own copies; shareholder attachments link to the original file until deleted. "
    "The company pack and staff admin pages read the rows through the records that cite them, all on the operator "
    "connection.",
    "tokens_registerimportdecision": "Append-only company approvals, applications and rejections of register "
    "imports, each bound to the deciding appointment and written by the bounded register command on the operator "
    "connection. Register readers see them through the import on the operator connection.",
    "tokens_registercorrectiondecision": "Retained company approvals and applications of register corrections "
    "applied before mistaken entries became deletable, each bound to the deciding appointment. The database "
    "refuses every new or changed row; a decision is deleted with its correction's entry. The company pack reads "
    "them on the operator connection.",
    "tokens_registerparticularschangedecision": "Retained company approvals, applications and rejections of "
    "member particulars changes from before the one-step edit, each bound to the deciding appointment. The database "
    "refuses every new or changed row. Register readers see them through the change on the operator connection.",
    "tokens_registerexport": "Immutable records of who prepared an inspection copy, a certificate, notice figures or a "
    "company pack from a share class's register; register CSV exports made before that download was removed remain "
    "as retained records. Each records in produced_through whether the company's pages or platform admin produced "
    "it. Every writer is on the operator connection: tokens/services/register.py "
    "prepare_inspection_copy and prepare_certificate for ShareTokenViewSet's register_inspection_copy and "
    "register_certificate actions; prepare_notice_figures for the register outputs admin; "
    "and tokens/services/company_pack.py _record for the issuer's "
    "CompanyViewSet.pack through tokens/services/company_pack_outputs.py prepare_company_pack and for "
    "CompanyPackAdmin.produce through produce_company_pack. The readers are on the same connection: "
    "tokens/services/register.py outputs_due, which finds the certificates and notice figures still owed for the "
    "register outputs admin and for _build_company_pack on both company pack paths; RegisterExportAdmin for staff; "
    "tokens/services/output_history.py inspection_copy_history and company_pack_history for "
    "ShareTokenViewSet.register_inspection_copies and CompanyViewSet.packs, which list to a company's current "
    "register readers or administrators only the inspection copies and packs whose produced_through records the "
    "company's own pages, never one produced in platform admin. Only tokens/services/former_holders.py "
    "purge_register_exports deletes them, on the retention clock.",
}

NOT_TENANCY = {
    "operators_operator": "A singleton naming the operator of this deployment.",
}

UNSCOPED = {**FRAMEWORK, **OPERATOR_ONLY, **NOT_TENANCY, **AWAITING_RLS}
