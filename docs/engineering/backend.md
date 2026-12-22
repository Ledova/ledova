# Backend

[Engineering](README.md) · [Documentation](../README.md)

Where backend code belongs, the rules it follows, and how the Django API implements company
workflows and notifications, for engineers changing `backend/`.
Request and response shapes are in the [OpenAPI schema](../../backend/schema/openapi.json); this
page keeps what the schema cannot express and links each business rule.

- [Backend apps](#backend-apps)
- [Backend layers](#backend-layers)
- [Backend rules](#backend-rules)
- [Admin row actions](#admin-row-actions)
- [External API consumers](#external-api-consumers)
- [Migrations](#migrations)
- [Company workflow API](#company-workflow-api)
- [Company identifiers](#company-identifiers)
- [Notifications](#notifications)

## Backend apps

One Django app per bounded concern. `backend/ledova_backend/settings/` is a package of per-concern
modules re-exported by `settings/__init__.py`.

| App              | Owns                                                                                                                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `operators`      | The single `Operator` configuration row, `GET /api/operator/` (that configuration, read by signed-in clients), and the operator console for configuration checks and the active company list |
| `authentication` | `CustomUser`, the `AuthViewSet`, JWT sessions, email verification codes                                                                                                                                                           |
| `users`          | Profiles, accounts, the `UserPreferences` row through which clients read the account summary, device tokens and notifications                                                                                                     |
| `companies`      | `Company`, its representative-authority request, appointment, invitation, signup-terms and retained revocation records, and the staff company-pack page                                                                           |
| `tokens`         | `ShareToken`, the stored register with its company decision records, employee award and vesting records, external capital and allotment records, member access and register outputs                                               |
| `integrations`   | SendGrid email and Expo push clients                                                                                                                                                                                              |
| `shared`         | Base model, health-check middleware, PostgreSQL connection and principal helpers, the policy catalogue and database setup, private storage and upload validation, the task enqueue helper, seeds and the backend test suite       |

## Backend layers

Most apps are laid out as `models/ querysets/ serializers/ services/ views/ tasks/ admin/`, taking
only the layers they need: `operators/` is flat modules, `integrations/` only `admin.py` (the rest
is one subpackage per provider), and `shared/` is partial. Add a layer only when a second caller
needs the same logic.

`users/` is the reference app. Where a rule and a file disagree, the rule wins and the file is
the backlog. [The layer gate](gates.md#the-layer-gate) enforces the table.

| Layer          | Owns                                                                                                                                                                                                                       | Never contains                                                                                        | Reference                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `models/`      | Fields, `TextChoices`, constraints, `__str__`, properties over own fields, single-row transitions (guard, set fields, `save(update_fields=...)`, at most about ten lines, raising the app's `APIException` on a bad state) | Queries on other models, multi-step workflows, external I/O                                           | `users/models/notification.py`                                      |
| `querysets/`   | Every reusable query: product selectors, status filters, `select_related` bundles, annotations, aggregates; wired with `objects = XQuerySet.as_manager()`                                                                  | Saves, side effects, calls into services                                                              | `users/querysets/user_account.py`                                   |
| `services/`    | Orchestration across models, external I/O (email, push), `shared.db.atomic` and `select_for_update`; the one place a multi-model workflow lives. Plain module-level `verb_noun` functions, named after the noun            | HTTP objects, serializers, `Response`                                                                 | `users/services/device_tokens.py`                                   |
| `serializers/` | JSON shape and input validation; writable FKs constrained in `get_fields()` by policies and product selectors                                                                                                              | Business rules, locking, queries beyond FK scoping                                                    | `ShareTokenCreateSerializer` in `tokens/serializers/share_token.py` |
| `views/`       | Permissions, `scoped_model` plus product filtering in `narrow()`, serializer choice, one service call, `Response`                                                                                                          | Raw `.objects.filter`, try/except that re-wraps an `APIException`, log lines that restate the request | `users/views/notification.py`                                       |
| `tasks/`       | `@app.task` / `@app.periodic`: load the row by uuid, call one service, return a dict                                                                                                                                       | Orchestration, state machines                                                                         | `users/tasks/notifications.py`                                      |
| `admin/`       | Registration, list/search/filter, operator actions that call the same model transition or service the API calls                                                                                                            | A second implementation of a workflow, HTML badge builders                                            | `users/admin/notification.py`                                       |

One exception to plain-function services: the provider clients under `integrations/` stay classes
because they hold a session or their settings. A class whose methods are all `staticmethod` is a
module spelled awkwardly: do not add one.

### When not to add a layer

- A service method with one caller that only forwards to the ORM: put the query in `querysets/`
  and call it from the view.
- A queryset method with one call site: inline the filter.
- A base class or mixin for one subclass; an exception class for one raise that DRF already
  covers; a manager that only wraps a queryset.
- A task that is never deferred; a periodic task for a one-off backfill (use a management command
  or the shell).
- A model, column or endpoint that records data nothing reads.

### Database guards

The [baseline manifest](../../backend/shared/database_setup.py) lists the guard families in
installation order. Each entry names the owning app, a complete SQL file in
`<app>/db/guards/v1/`, any operator-only tables to protect and any table whose absence skips
the entry. Django runs the two groups at their original points in the migration graph.

- `shared/0001_database_guards` sets up roles, numeric columns, policies and grants before
  `DATABASE_GUARDS`. Later families can call earlier ones. The baseline holds one definition
  per function signature, including the final transfer checks and mirror behaviour.
- `authentication/0002_terms_guards` imports [terms_guards.py](../../backend/authentication/terms_guards.py)
  to run `AUTHENTICATION_TERMS` once its table exists.
- The [installer](../../backend/shared/db/install.py) runs each file intact. PostgreSQL quotes
  role names as literals for comparisons (`@@operator_role`) and identifiers for grants
  (`@@operator_ident`). [Operator table protection](../../backend/shared/db/guards/v1/operator_table.sql)
  forces RLS, removes app access and grants the operator read, insert, update and delete.
  [Disposal receipts](../../backend/companies/db/guards/v1/disposal_receipt.sql) have their
  own SQL because the operator must have no delete grant.

Keep this manifest, the v1 files, role quoting, [policy inputs](../../backend/shared/db/policies_v1.py)
and their installer imports frozen. Applied migrations `companies/0003`, `companies/0004`,
`tokens/0002` and `users/0003` still call `guard_path`, `function_source` and
`install_database_sql`. Only those callers select individual statements. The compatibility
helper requires exactly one complete matching statement in the versioned file.
For new work follow [Migrations](#migrations).

## Backend rules

- Services orchestrate, views adapt HTTP and querysets own reusable queries; new or touched
  service modules use plain functions ([the layer gate](gates.md#the-layer-gate)).
- Use `shared.db.atomic` and `shared.db.on_commit` with an explicitly selected connection
  ([the connection-binding gate](gates.md#the-connection-binding-gate)).
- No Django signals except the private-file lifecycle receiver that `shared/apps.py` connects from
  `shared/storage.py`: `post_delete` deletes a private file once its row is gone, whichever path
  deleted the row. A cascade delete never reaches a service, so an explicit call in each delete path
  cannot cover it.
- No new manager packages; querysets use `as_manager()`. `CustomUserManager` handles account
  creation. Product selectors remain on the queryset.
- Keep raised exceptions in the app's `exceptions.py` and use DRF's standard exceptions for
  ordinary validation, permission and not-found errors. Preserve actionable API messages.
- Never return raw provider exception text
  ([the error body gate](gates.md#the-error-body-gate)).
- Bind loggers with `logging.getLogger(__name__)`, log operational errors in services and tasks
  rather than duplicate request lines in views, and log IDs instead of email, password or token
  values or whole bodies ([the logging privacy gate](gates.md#the-logging-privacy-gate)).
- Declare the response schema at every routed method
  ([the schema response gate](gates.md#the-schema-response-gate)).
- Test helpers never override reserved `TestCase` methods
  ([the test shadowing gate](gates.md#the-test-shadowing-gate)).
- Keep `TextChoices` beside their model and numeric thresholds in app constants.
- Paged lists return 25 rows at a time, and `page_size` asks for up to 100
  (`shared/api/pagination.py`). The `search` filters on companies and share classes match the whole
  text.
- Inaccessible list and detail querysets give empty lists or 404, never a 403 that confirms a
  hidden row.
- JSON is camel-case on the wire: `djangorestframework_camel_case` renders responses in camelCase
  and parses requests in either spelling. This document uses the serializers' snake_case names.

## Admin row actions

Register custom admin row mutations with `admin_action_path` / `admin_action_re_path` from
[admin_actions.py](../../backend/shared/utils/admin_actions.py). The helper checks model change
permission, resolves the row through the admin's queryset, checks object change permission, and
passes the instance to the view; a callable `rows` can widen related fetching without discarding
an empty queryset. Row routes capture `uuid`. A page over no single row, such as the register
outputs due, uses `admin_page_path`, which checks model change permission only. File reads use
`admin_file_path` from [admin_files.py](../../backend/shared/utils/admin_files.py), which checks
model and object view permission instead.

These named-staff actions follow admin's 403 permission behaviour; `is_staff` alone is not
enough. The layer gate refuses bare admin-view registration outside its
helper allowance.

Admin fields keep the API's edit boundaries. `CompanyAdmin` edits go through the bounded
`update_company` service and its `EDITABLE_FIELDS`
([company information rules](../business/companies.md#company-information)), which
stay read-only unless the staff member personally holds a current `admin` appointment for that
company or the draft-setup exception applies (`companies/admin/company.py`). It cannot add or
delete a company, registration uses its bounded service, and the owner is read-only.

## External API consumers

A route without a bundled client or platform staff use is kept only for a consumer recorded here.
None is recorded.

## Migrations

- Model changes require migrations; CI's drift step (`makemigrations --check --dry-run` in
  `make backend-test`) refuses a missing one.
- Never edit or delete an applied migration. Make subsequent changes in a forward migration.
- A schema change that changes the live RLS catalogue needs its policy-install migration too
  ([policy catalogue](security.md#policy-catalogue)).
- Put the complete SQL for each guard change in a new forward migration. Use
  `migrations.RunSQL` for fixed SQL. For role-dependent SQL, keep the template in that migration
  and use `RunPython` with the schema editor's connection and `shared.db.roles.quoted_roles`.
  Request literals for comparisons and identifiers for grants. Preserve ownership, search
  paths, grants and trigger timing. Drop obsolete objects explicitly.
- Depend on the latest migrations that write the same schema, function name and argument
  types, including across apps. For example, a change to `public.companies_guard_disposal()`
  must follow `companies/0003`, `tokens/0002` and `users/0003`, directly or transitively.
  The latest migration supplies the effective definition. Never read current guard files or
  import a mutable catalogue into a new migration.
- For a guard change, compare a fresh PostgreSQL install with an upgrade from the previous
  supported revision. Check function definitions and privileges, trigger definitions and
  deferral, RLS flags, policies, table grants, roles and memberships. Exercise the affected
  behaviour and run both RLS checks. For a refactor the catalogues should match the original.
- A data step in a migration that also changes a guarded table settles its deferred checks
  (`SET CONSTRAINTS ALL IMMEDIATE`) before Django runs the migration's deferred index and foreign-key
  SQL, which PostgreSQL refuses while trigger events are pending.
- A migration that removes a model with stored files deletes them through the storage API once its
  transaction commits. A callable an applied migration imports stays importable after its model
  goes.
- A migration that removes retained records the owner has not decided about refuses while any exist,
  and changes nothing, naming what it found ([decision](../decisions.md#all-blockchain-code-removed)).
  When it counts rows, it does so with `row_security` off, so a migrating role the policies would
  filter stops with PostgreSQL's row-level security error instead of counting no rows. No model
  references a publication's stored files any more, so the
  [orphan sweep](../operations/jobs-and-storage.md#previewing-the-upload-sweep) never deletes files
  under `companies/<uuid>/publications/`, and a database the migration refused keeps them while
  later code runs. The same retention protects files under
  `companies/<uuid>/register-corrections/`:
  [`tokens/0002_remove_correction_family`](../../backend/tokens/migrations/0002_remove_correction_family.py)
  refuses while retained correction rows exist, and later code no longer defines their model.
- Where anyone else is working, claim the migration number in a comment on the plan issue before
  pushing it. Where two migrations fork off one parent, the second to land re-points one
  dependency line in its rebase.

The history starts from fresh initial migrations generated from current models
([decision](../decisions.md#tests-within-a-ci-time-budget-and-fresh-migrations)). They install the schema, the
PostgreSQL roles and grants, RLS policies, functions and triggers, and the history, share-total and
issuance safeguards. `shared/0001_database_guards` runs `shared/database_setup.py`, which installs
the original catalogue and the [ordered guards](#database-guards),
and keeps the share columns of awards, allotments and contributions as unbounded `numeric`.
`authentication/0002_terms_guards` installs the account Terms acceptance guard. The baseline was regenerated when offerings were removed
([#1421](https://github.com/Ledova/ledova/issues/1421)), then reset again on 17 December 2026 to
drop the migration-only apps, retirement migrations and inert guard bodies
([#1980](https://github.com/Ledova/ledova/issues/1980)). No old-chain rewind, equivalence, adoption
or per-migration upgrade test is required
([backend verification](testing.md#backend-verification)). A database on an older migration graph
needs a [fresh rebuild](../decisions.md#tests-within-a-ci-time-budget-and-fresh-migrations); there is no adoption
path. `migrate` refuses a database whose recorded migrations are no longer in the source, before
applying anything, and names the fresh-rebuild rule in its error.

The mirror guards keep the exact company, name and address of a selected award-only recipient in
first copied holdings through commit. Earlier same-company ledger entries establish existing
membership independently of the current snapshot, so registered members keep their normal
particulars flows.

Award recipients have person records:

- An award for a new recipient creates their member and award-sourced particulars, and the member
  and particulars guards accept only that award as the source.
- The copied first holdings are compared with the person's current particulars.
- The member identity behind member access holds while the person has an award.
- Grant and allotment digests omit an empty award source, so digests for other members are unchanged.

The members response lists award-only people, award recipients who have never been on the
company's register, only to readers of the company's awards (current register appointees).
`on_register` is true for a member who holds or has held shares on one of the company's registers,
and false for anyone else, such as an award-only person or a person added before any shares. Its
`award_recipients` list stays empty. Private award evidence is not returned, and the RLS policies
and grants are unchanged.

## Company workflow API

Share-change commands require an explicit company event date, separate from actual recording and
decision timestamps. Retained unknown dates are not backfilled; the
[register mechanism](records.md#company-event-dates) owns the exact chronology, digest, projection
and output rules.

Register decisions follow four steps; who may take each is in
[how a company decision works](../business/README.md#how-a-company-decision-works). Employee
awards, vesting events and member-access commands prepare under a retry key and take no decision;
authority requests and team commands take a retry key and, where needed, an exact
declaration; company detail edits act on the caller's current administration.

1. Prepare. The caller supplies a caller-scoped retry key (`idempotency_key`, or `operation_id`
   for register proposals) and, where company authority is needed, their exact appointment. The
   server validates any upload, freezes the inputs, identities and evidence fingerprints, and
   retains the record. An identical retry returns it; the same key with any change conflicts.
2. Preview. The preview for the caller's appointment reports unmet requirements and answers a
   digest binding the record, decision kind, person, appointment, reason and, where an effect
   depends on it, the current state.
3. Decide. The decision carries that digest, a retry key and `confirmation: true`. A changed digest
   or a reused key with different inputs answers 409, unmet requirements 400 naming them, and an
   inaccessible record 404, never 403. An identical retry returns the retained result through
   current read permission, even after the conditions for a new effect have changed.
4. Apply. One transaction locks the company before the actor and affected rows, rechecks the
   appointment, uses the database clock after lock waits, and commits the effect, the decision and
   any projection (such as holdings) together.

Each step needing company authority rechecks it after taking the company lock, so a revocation
that commits first refuses the step and records nothing. Requests, decisions, withdrawals and
revocations are append-only, keep their actual actor, appointment, retry key, digest and
database-stamped time, and are checked by database triggers; customer requests reach them only
through the bounded services. The exceptions are `DELETE` on a proposal still awaiting a decision
(allotments, transfers, grants and imports): the
`register_proposal_delete` command, under a `proposal` receipt and current preparation authority,
removes it with its decisions, and an allotment's agreement and contribution. A particulars change
has no `DELETE` route or pending deletion: `register-particulars-changes/` serves the `GET` list
and `file/`, and `POST` for the one-step edit; the deletion service accepts only those four
decision families, and a legacy particulars change left `submitted` is readable only. `DELETE` on a member
invitation or a team invitation that was never accepted runs `invitation_delete` under an
`invitation` receipt and current administration. `DELETE` on a shareholder document runs
`register_document_delete` under a `document` receipt and current preparation authority; it removes
the document's stored file too when nothing else references it. `DELETE` on a person
(`register-people/<member>/?company=`) runs `register_person_delete` under a `person` receipt when
nothing on the register names them; it needs preparation, or administration when the person has
member invitations or access. The people list reports `deletable`. `DELETE` on a register entry
(`tokens/<class>/register/entries/<entry>/`) runs `register_entry_delete` under an `entry` receipt
and current preparation authority for an issue or transfer with the allotment, grant or transfer
record behind it. It removes that record with its approvals (and an allotment's agreement and
contribution) and any cessation the entry recorded, detaches particulars it captured, and refuses
the opening, a retained compensating correction (`correction`) and a copied-opening correction
(`mirror_correction`). It also refuses, naming the later entry to delete first, when a later entry
would go below zero or no longer end or bring back a holding as recorded; the database then links
the later entries again. The entries list reports `deletable` per reader. An uncertain reply is resolved by resending the exact original body
and key: current read access recovers the retained receipt, even after the appointment has
expired or the proposal has changed stage. No replay after process loss is promised, and a client
never infers success from a lost response.

| Family                            | Route prefix                                                                                                            | Business rules                                                                                                                                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Authority requests                | `/api/v1/company-authority/requests/`                                                                                   | [Authority](../business/companies.md)                                                                                                                                                                  |
| Team invitations and appointments | `/api/v1/company-authority/invitations/`, `/appointments/`                                                              | [Team](../business/companies.md#team-invitations-and-appointments)                                                                                                                                     |
| Company details                   | `/api/v1/companies/`                                                                                                    | [Company information](../business/companies.md#company-information), [deleting a company](../business/companies.md#deleting-a-company)                                                                 |
| Register evidence and setup       | `/api/v1/tokens/register-evidence/`, `register-member-documents/`, `register-imports/`, `register-particulars-changes/` | [Register](../business/register.md)                                                                                                                                                                    |
| Grants, awards and allotments     | `/api/v1/tokens/register-grants/`, `register-awards/`, `register-award-vestings/`, `register-allotments/`               | [Grants](../business/issuing-shares.md#non-paid-grants), [awards](../business/issuing-shares.md#employee-awards-and-vesting), [allotments](../business/issuing-shares.md#external-investor-allotments) |
| Transfers                         | `/api/v1/tokens/register-transfers/`                                                                                    | [Transfers](../business/register.md#non-paid-transfers-between-members)                                                                                                                                |
| Member access                     | `/api/v1/tokens/member-invitations/`, `member-associations/`, `member-records/`                                         | [Member access](../business/member-records.md#member-access)                                                                                                                                           |
| Register outputs                  | `/api/v1/tokens/{uuid}/register/` (`certificate/`, `inspection-copy/`), `/api/v1/companies/{uuid}/pack/`                | [Outputs](../business/member-records.md#outputs-at-a-glance)                                                                                                                                           |

Owning apps are in [backend apps](#backend-apps). Register routes and family requirement codes
are in [register commands](records.md#register-commands).

### Shareholder documents

`RegisterMemberDocument` retains a category and immutable links to a company, member, share class
and private supporting `RegisterEvidence`; an attachment made during setup also names its applied
`RegisterImport`. Import member rows freeze each attachment's evidence, category and file snapshot
at preparation, recheck the bytes before application, and create the links only after the actual
members exist. This copies existing holdings without manufacturing an issuance. An applied
import's read marks each row attachment `attached` while its link remains, so a copied-opening
correction leaves deleted attachments out. Rows that name one are refused at preparation, approval and
application (`document_deleted`).

`/api/v1/tokens/register-member-documents/` lists attachments with pagination and optional `company`,
`member` and `token` filters. POST adds one to an existing holding under a current preparation
appointment, keeping its actor and retry key. Reads and `/{uuid}/file/` downloads require current
exact-company register authority; the file route rechecks its size and SHA-256. DELETE removes one
under current preparation authority, with its evidence when nothing else uses it. These bounded
operator routes expose no files through member or public projections. Categories describe the
company's files and grant no disclosure or certificate-verification status
([business rules](../business/register.md#shareholder-documents)).

### Register decisions

Share-class creation at `POST /api/v1/tokens/` keeps the existing request shape. Its company
selector uses `register_preparable_by`, and the service rechecks the actor's current personal
administrator/preparer authority inside `register_command` with the `register_class_create`
operation. The command locks the company, actor, profile and the actor’s appointments for that
company. Ownership and platform staff status supply no creation authority. Metadata creation makes
no ownership entry; the opening and each issue retain their own actor and appointment records.

Class metadata changes use `PATCH /api/v1/tokens/{uuid}/` with only `name`, `symbol`, `tokenType`
and the current `expectedUpdatedAt`; class deletion uses `DELETE` on that detail route with
`expected_updated_at` in the query. Detail responses expose `canEditDetails`, `canDelete` and
`deletionBlockedReason` for the current actor; the reason is available only to current preparers.
List responses include the same actor-scoped deletion eligibility, reasons and versions. The bounded commands in
[class_lifecycle.py](../../backend/tokens/services/class_lifecycle.py) recheck personal preparation
authority, lock the class and register, and refuse stale versions. The
[SQL guard](../../backend/tokens/db/guards/v1/class_lifecycle.sql) requires the exact
company command for detail edits and rechecks authority at commit.

Deleting a class follows the [company deletion](security.md#account-closure-and-export) path with a
`share_class` receipt under the `register_class_delete` operation: it collects every row that
depends on the class through its foreign keys, refuses any unsupported relationship, and deletes
the rows the receipt lists in one transaction. A person's
recorded particulars that came from the class stay, detached from that source, so the person keeps
their name and address. After commit, Ledova attempts to remove files referenced only by deleted
rows. The receipt's trigger admits only a current preparer or administrator of that company. The
[business rules](../business/issuing-shares.md#share-classes) define the edit and deletion limits.
[Staff admin](../../backend/tokens/admin/share_token.py) keeps existing class metadata read-only and
disables adding and deleting.

Every company-decided register proposal family is a `DecisionFamily` in
[register_decisions.py](../../backend/tokens/services/register_decisions.py), served by a
`RegisterProposalViewSet` with `decision-preview/` and `decide/`. The kinds are `approve`, `apply`
and `reject`, the preview digest comes from the family's SQL digest function, and a conflict is 409
`register_change_conflict`.
Shared requirement codes:

| Requirement                             | Meaning                                                                                                                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `appointment_capability_required`       | The appointment holds neither `admin` nor the capability the decision needs                                                |
| `<subject>_decided`                     | The proposal is already applied or rejected, for example `import_decided` or `transfer_decided`                            |
| `company_provided_evidence_required`    | A retained staff-era proposal, which can only be rejected, or deleted while pending                                        |
| `already_approved`                      | A current approval exists                                                                                                  |
| `approval_required`, `approval_lapsed`  | Application needs a current approval; an earlier approver's appointment ended                                              |
| `evidence_unavailable`                  | A retained copy no longer matches its size or SHA-256; checked by each family that retains evidence                        |
| `reason_required`, `reason_not_allowed` | Rejection needs a reason ([limit](../business/README.md#how-a-company-decision-works)); approval and application take none |

Each family adds its own effect requirements.

### Company status

`companies/services/authority.py:admit_authority_request` admits the first administrator's request
and, in the same transaction, moves the company from Draft to `ACTIVE`, setting `activated_at` from
the database clock and advancing its revision
([company status](../business/companies.md#company-status)). No business register is consulted and
no one reviews the company. The company guard admits this `admission` transition only for the
owner's draft, with that owner's current initial appointment and an `activated_at` taken inside the
transaction. No activation receipt is kept. Staff warning
recovery and reinstatement stay in `companies/services/company.py:transition_company`; returning to
Active needs an earlier `activated_at` or a historical officeholder attestation
([rule](../business/companies.md#staff-company-controls)).

### Authority requests and team

`/api/v1/company-authority/requests/` takes JSON without a file or checked multipart with an
optional file, and pages the caller's own history; detail and `file/` resolve only the caller's own
request. It freezes raw and normalised identities, the file's SHA-256, size and type when
supplied, and the requested scopes and expiry. A no-file request keeps empty file metadata and
returns `file_url: null`, with no placeholder document. No caller-supplied verification result or
representative account is accepted. Retries under the requester-scoped key return the retained
request even after the company leaves draft or changes owner, comparing incoming bytes, filename,
MIME type and terms with the retained digest and current identities without rescanning; a new key
validates any file and rechecks draft ownership.

`admit/` reruns the [admission checks](../business/companies.md#company-signup) on the live
requester and draft and creates one immutable initial appointment per company; a refused check
creates none, and a repeated admission returns the retained outcome.
Admission and `withdraw/` share the request lock, so whichever commits first excludes the other; a
repeated `revoke/` returns its original outcome.

Who reads which authority record is in [company rows](security.md#company-rows). Invitation
issuance returns a random code once, with `Cache-Control: private, no-store`, and the database
keeps only its SHA-256; an identical retry returns the invitation with `code: null`, and a changed
company, source, scope or explicit date conflicts
([team rules](../business/companies.md#team-invitations-and-appointments)).
`appointments/{uuid}/signup-terms/` acts on the caller's own current personal `admin` appointment
for that exact company and returns it with a read-only `signup_terms` receipt (`null` in the list
until accepted): the original admission's when that already records this version, otherwise one
immutable `CompanySignupTermsAcceptance`.

Capabilities are six independent values,
`admin`, `prepare`, `approve`, `apply`, `finance` and `read_register`
([company capabilities](../business/README.md#company-capabilities)).

## Company identifiers

ACN and ABN check digits are checked on validated form and serializer write paths: the fields carry
the algorithms in [validators.py](../../backend/companies/validators.py) as `validators=[...]`, so
the admin's `ModelForm.full_clean` and the serializers run them and the API answers 400. A direct
ORM write skips field validators, but the `companies_administration` trigger
(`companies_valid_identifiers` in `companies/db/guards/v1/core.sql`) refuses a new company, or an edit
changing the ACN or ABN, whose check digits fail or whose non-empty ABN is not the ACN with two
check digits in front; only the migration role bypasses it. `Company.clean()` applies the one rule
needing both fields, `abn_carries_acn`
([rules](../business/companies.md#company-information)). The ABN check is a modulus of
89 and catches every single-digit error; the ACN check is a weighted modulus of 10 and does not.

## Notifications

Application workflows write `Notification` rows through `NotificationService.notify_user`
([notifications.py](../../backend/users/services/notifications.py)) from the
`send_push_notification` task in
[users/tasks/notifications.py](../../backend/users/tasks/notifications.py). A sender only defers
the job, so the in-app inbox (dashboard bell, mobile inbox) needs a running Procrastinate worker;
with none, the change succeeds and the inbox stays empty until a worker drains the queue. Staff can
add, change and delete rows in the Django admin (`users/admin/notification.py`); a row added there
sends no push.

Each notice names its kind as `data.type`, and the dashboard bell opens that kind's page:

| Kind (`data.type`) | Sent by                                                                                 | The bell opens |
| ------------------ | --------------------------------------------------------------------------------------- | -------------- |
| `company`          | Retained history only: the sender is retired, and no company status change sends one    | Profile        |
| `publication`      | Retained history only: the sender went with shareholder publications                    | Nothing        |
| `transaction`      | Retained history only: the sender went with wallets                                     | Nothing        |
| `certificate`      | Retained history only: the sender went with members' certificate requests               | Nothing        |
| `award`            | `tokens/services/member_events.py`, when shares vest under a member's award             | Award details  |
| `holding`          | `tokens/services/member_events.py`, when a grant or allotment issues shares to a member | Certificates   |

Other kinds, including earlier particulars and eligibility notices, stay in the inbox without an
action. Award and holding notices go only to the member's current association. They name the
company and, for holdings, the class. They omit quantities. Each carries `record` (the association),
with `award` for vesting or `token` for an issue. The web bell checks the current association
and opens the award on Dashboard or the member's class in Certificates. The destination checks
the association again. If access changes, it reports the missing record without opening another
membership or the company's register. [Mobile](mobile.md) also opens these two kinds from the
inbox or a tapped push. [Server push delivery](../operations/configuration.md#push-notifications)
is disabled by default. In-app notices still use the worker.

Next: [security model](security.md), [records engine](records.md), [testing](testing.md) and
[gates](gates.md).
