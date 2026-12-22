from shared.db import policies_v1

ADMITTED = policies_v1.ADMITTED
BYPASSES_THE_POLICIES = policies_v1.BYPASSES_THE_POLICIES
HELPERS = policies_v1.HELPERS.copy()
POLICIES = policies_v1.POLICIES.copy()

READS_WIDER_THAN_OWNERSHIP = {
    "Current personal company administration": (
        "companies/querysets/company.py administrable_by; companies/services/administration.py company_contact",
        "The principal-bound definer returns only company UUIDs for current personal admin appointments or genuine "
        "unrooted owner drafts. It sees retained initial roots regardless of their RLS visibility. Basic "
        "responses expose only the existing contact name and email, without admitting raw profiles or accounts.",
    ),
}

FRAMEWORK = policies_v1.FRAMEWORK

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
    "django_migrations": "Django's applied-migration ledger, written and read by the migrate role "
    "during migrations; the app role receives no grants.",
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
    "tokens_registerexport": "Immutable records of who prepared an inspection copy, a certificate, notice figures or a "
    "company pack from a share class's register; register CSV exports made before that download was removed remain "
    "as retained records. Each records in produced_through whether the company's pages or platform admin produced "
    "it. Every writer is on the operator connection: tokens/services/register_inspection_copies.py "
    "prepare_inspection_copy and tokens/services/register_certificates.py prepare_certificate for "
    "ShareTokenViewSet's register_inspection_copy and register_certificate actions; "
    "tokens/services/register_outputs.py prepare_notice_figures for the register outputs admin; "
    "and tokens/services/company_pack.py _record for the issuer's "
    "CompanyViewSet.pack through tokens/services/company_pack_outputs.py prepare_company_pack and for "
    "CompanyPackAdmin.produce through produce_company_pack. The readers are on the same connection: "
    "tokens/services/register_outputs.py outputs_due, which finds the certificates and notice figures still owed for "
    "the register outputs admin and for _build_company_pack on both company pack paths; RegisterExportAdmin for staff; "
    "tokens/services/output_history.py inspection_copy_history and company_pack_history for "
    "ShareTokenViewSet.register_inspection_copies and CompanyViewSet.packs, which list to a company's current "
    "register readers or administrators only the inspection copies and packs whose produced_through records the "
    "company's own pages, never one produced in platform admin. Only tokens/services/former_holders.py "
    "purge_register_exports deletes them, on the retention clock.",
}

NOT_TENANCY = policies_v1.NOT_TENANCY
CLASSIFIED_TABLES = frozenset((*POLICIES, *FRAMEWORK, *NOT_TENANCY, *OPERATOR_ONLY))
