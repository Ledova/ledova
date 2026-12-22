# Register and records engine

[Engineering](README.md) · [Documentation](../README.md)

How the register of members, its outputs, the company pack and a person's own data export are
stored, protected and verified; who may do what, and why, is in the business
section each part links to. Request and response fields, filters and file sub-routes are in the
[OpenAPI schema](../../backend/schema/openapi.json), so this page keeps what the schema cannot
express, naming request fields in the serializers' snake_case and response fields in camelCase
([wire casing](backend.md#backend-rules)).

Contents:

- [Register ledger](#register-ledger)
- [Register commands](#register-commands)
- [Reads and exports](#reads-and-exports)
- [Output formats](#output-formats)
- [Company pack format](#company-pack-format)
- [Account-data export](#account-data-export)

## Register ledger

### Code, tables and guards

The register services in `backend/tokens/services/` are
[register.py](../../backend/tokens/services/register.py) (stored reads and CSV),
[register_inspection_copies.py](../../backend/tokens/services/register_inspection_copies.py) and
[register_certificates.py](../../backend/tokens/services/register_certificates.py) (inspection copies and
certificates), [register_outputs.py](../../backend/tokens/services/register_outputs.py) (notice figures and
statutory output tracking), [register_events.py](../../backend/tokens/services/register_events.py) (appending and verifying
entries, and the issue step investor allotments and non-paid grants share),
[former_holders.py](../../backend/tokens/services/former_holders.py) (the former-member purges),
[register_decisions.py](../../backend/tokens/services/register_decisions.py) (decisions shared by
every family) and [company_pack.py](../../backend/tokens/services/company_pack.py) with its
`company_pack_*.py` modules.

`ShareRegister` is a class's register head (`sequence`, `head_hash`, `issued_supply`),
`RegisterEntry` the append-only log and `RegisterPosition` the holdings projection (`shares`,
`entered_on`, `last_entry`). `RegisterMember` is a company-scoped member id,
`RegisterMemberParticulars` the recorded name and residential address and `RegisterMemberCessation`
an exit from an imported register. `ImportedFormerMember` holds the former members an import
copied, and `RegisterExport` output fingerprints.

`RegisterPersonRegistration` is the attributable source for a person added before holding shares.
The company-scoped `register-people/` read requires a current register-reader appointment; its
write requires current preparation or administration authority under the locked company command.
An exact operation retry returns the same registration; changed data conflicts. It creates only
the company member ID and particulars with `source_registration`, never a position, register
entry, award, account or invitation. PostgreSQL checks the company, actor, appointment and matching
particulars at commit and preserves the registration. People choices report `on_register` and
`has_awards` separately, so a person without shares is not labelled an award recipient. Existing
null registration sources stay absent from older snapshots and decision digests.

PostgreSQL enforces the ledger. The [baseline manifest](../../backend/shared/database_setup.py)
orders the [register guards](../../backend/tokens/db/guards/v1/), enables and forces RLS on the
member-access, award and allotment tables, and revokes every privilege on them from the
application role. [core.sql](../../backend/tokens/db/guards/v1/core.sql) admits
`mirror_correction` in the entry guard. [mirror.sql](../../backend/tokens/db/guards/v1/mirror.sql)
checks the import and correction. Every register table's write term is `false` for the
application role, so register commands write on the operator connection inside a bounded company
operation ([tenancy](security.md#roles-and-principal)). Neither role holds `TRUNCATE`. The schema
owner remains trusted: the hash chain is no externally anchored proof against a schema owner who
rewrites the whole history and every hash.

### Entries and the hash chain

A register starts empty (sequence 0, supply 0, head 64 zeros) for its own company and class; its
first entry is the opening, which may be explicitly empty. The kinds are `opening`, `issue`,
`transfer`, `cessation`, `correction` and `mirror_correction` ([what each
means](../business/register.md#register-entries)). `correction` is retained historical only:
current write guards accept neither a new `correction` entry nor any new `corrects` link, and the
former correction proposal tables were removed by `tokens/0002_remove_correction_family`. Its `kind`
and `corrects_id` remain in the entry hash and preimage, so verification, company pack `entries.json`,
notice figures, certificate/output-due reversal checks, register/member history responses and the
web/mobile history labels must keep recognising it. `mirror_correction` is the current copied-opening
correction: it has no `corrects` link, is never deletable, certified or listed in notice figures, and
is written only by an applied import correction. `RegisterAwardVestingReversal` is a separate
award-entitlement fact recorded through `register-award-vesting-reversals/`, not a register entry.

`record_entry` in register_events.py runs only on the operator connection. It locks the head,
returns the existing entry when an operation UUID repeats with identical values, conflicts when any
value changed, and refuses an issue or transfer dated before the latest entry. The `BEFORE INSERT`
trigger `tokens_guard_register_entry` then:

- locks the head `FOR UPDATE` and requires the opening first and only first;
- requires `changes` to be an array of objects with exactly `member` and `shares`, members distinct,
  sorted and of the register's company, and shares nonzero integer strings;
- keeps every holding and the issued supply within 0 to 2^256 − 1, lets an opening or issue only
  add, and requires a cessation to remove the whole holding;
- requires one change for an issue or cessation and two summing to zero for a transfer;
- refuses a new entry that names an earlier one in `corrects`: no `correction` is recorded any more,
  and one recorded earlier keeps naming the entry it compensates;
- assigns the sequence, `previous_hash` and `entry_hash`.

`tokens_project_register_entry` then updates each position (resetting `entered_on` when a holding
rises from zero), its `last_entry`, and the head's sequence, hash and supply in the same
transaction. For a new company-dated grant, allotment or direct transfer, the position’s entry
date uses the actual entry recording day in UTC. `tokens_register_transition_on` derives this for
both projection and verification; older entries keep their prior projection convention.
Triggers refuse entry and member rewrites and deletes, position and head writes outside
the projection (`tokens_guard_register_position`, `tokens_guard_share_register`) and moving a
registered class to another company. The exception is an `entry` deletion receipt
([deletion protection](#deletion-protection)): after its one listed entry is deleted,
`tokens_reproject_register` renumbers each later entry, recomputes its `previous_hash` and
`entry_hash`, recalculates every position (dropping one no entry names any more), clears a cessation
return the entry recorded and resets the head. The guards admit only those writes, at trigger depth,
for that receipt's register, and the trigger refuses any later running balance below zero, a
cessation entry that no longer empties a holding or a recorded cessation that no longer holds. Entries carry member UUIDs and share changes, never names or
residential addresses.

A `mirror_correction` is written only by an applied import correction. `tokens_guard_mirror_entry`
requires its changes to equal `tokens_mirror_changes`, the signed difference between the new
snapshot and the positive holdings, its date to be the snapshot's `as_at`, a current approval and
apply decision, and `tokens_mirror_correction_ready`: the base sequence and head unchanged, no entry
other than the opening and mirror corrections, and no member invitation, association or particulars
change. On a register with an applied import, `tokens_record_member_cessations` writes a
`RegisterMemberCessation` when a member with recorded particulars falls to zero, and marks its
return when a later entry restores a holding.

`verify_register` replays a register on the operator connection: contiguous sequences, each
previous-hash link, each stored hash against `tokens_register_entry_hash`, and the replayed
positions, `entered_on` dates, head and supply against storage; an uninitialised head fails.
`register_foundation verify` runs it ([verifying stored
records](../operations/recovery.md#verifying-stored-records)), and `register_foundation
load-synthetic-opening` records a development opening ([demo
data](../getting-started.md#demo-data)).

### Hash preimages

An entry's hash is the lowercase hex SHA-256 of the UTF-8 text of a PostgreSQL JSONB array of, in
order:

1. the format marker `ledova-register-v1`;
2. the entry `uuid`, `register_id` and `operation_id`;
3. the `sequence` and `kind`;
4. `effective_on` as `YYYY-MM-DD`;
5. `changes`, sorted by member;
6. `corrects_id`;
7. `recorded_by_id`, the number of the platform account that recorded it;
8. `previous_hash`, 64 zeros for the first entry;
9. `created_at` in UTC as `YYYY-MM-DDTHH:MI:SS.ffffffZ`.

`tokens_register_entry_hash(entry)` computes the digest and `tokens_register_entry_preimage(entry)`
returns the text it covers ([core.sql](../../backend/tokens/db/guards/v1/core.sql)).

Reproducing PostgreSQL's JSONB text rendering elsewhere would be its first copy anywhere, so the
company pack carries the preimage text beside every entry. The builder refuses any entry whose
preimage does not digest to its stored hash, so a reader needs only a JSON parser and SHA-256.

### Holdings and identity resolution

`stored_register` reads the head, supply, positions and former members in one
`REPEATABLE READ, READ ONLY` transaction (`_snapshot`), which every output and the company pack
reuse, so an entry recorded meanwhile cannot make them disagree. A row is a positive
`RegisterPosition`, ordered by shares then member id, with its percentage, the holding over issued
supply, rounded to two places. A class with no register, or at sequence 0,
reports `initialized: false` and no rows; an opened register with no holdings, `initialized: true`.

`_member_identity` takes a member's name and residential address from `RegisterMemberParticulars`;
a member with none recorded is `unidentified` ([the
rule](../business/register.md#members-holder-types-and-identity)).
[Amount paid](../business/register.md#amount-paid-and-date-entered) comes from the applied import's
allotments and `_external_amounts_paid` (an applied AUD allotment whose ISSUE entry and
company-recorded receipt match its consideration); any other issue records none. Date entered comes
from the position and `imported_membership_dates`.

The company Dashboard's ownership summary counts distinct members from each opened class's holders
read ([register-ownership.ts](../../packages/shared/src/utils/register-ownership.ts)).

### Former members

`ImportedFormerMember` and `RegisterMemberCessation` rows are read from the same snapshot as the
holdings and listed newest cessation first, with the head entry's creation time as their as-at time
([former members](../business/register.md#former-members)). A cessation keeps the particulars
recorded when the member fell to zero. No application role writes either table: appointees read
former members through the register reads. The purge is in
[retention clocks](security.md#retention-clocks).

### Deletion protection

The register spine `Company -> ShareToken -> {ShareRegister, RegisterImport, RegisterGrant,
RegisterTransfer, RegisterAllotment, RegisterAward}` uses `PROTECT`, which admin
removal of test data still respects. The database guards refuse ordinary deletes. Company delete
commands are the exceptions, each through a receipt whose exact-row manifest the guards check: an
administrator [deletes the company](security.md#account-closure-and-export) or an invitation never
accepted, and a preparer deletes a share class with all its records
([class lifecycle](backend.md#company-workflow-api)), a pending decision proposal (allotment,
transfer, grant or import), a shareholder document, a person nothing on the register names
(administration when it removes their access) or an issue or transfer entry with the record behind
it. Each needs current company authority, and a class delete also needs an unchanged version. They
keep guards and foreign-key checks, grant no delete access to the admin and do not erase an account
or another company.

## Register commands

Decision-family register proposals (imports, grants, transfers and allotments) follow the prepare,
preview, decide and apply protocol of the [company workflow API](backend.md#company-workflow-api),
with the shared decision routes and requirement codes of
[register decisions](backend.md#register-decisions); who may take each step is in [how a company
decision works](../business/README.md#how-a-company-decision-works). One-step edits and the other
commands below record directly without decision families. Routes are under `/api/v1/tokens/`
([urls.py](../../backend/tokens/urls.py)). Preparation refuses a record of a company where the
caller holds no current appointment.

### Evidence uploads

`POST register-evidence/` (multipart) answers a receipt with the file's size, media type and
SHA-256; an identical retry under the same `idempotency_key` returns it, and the same key with a
different file conflicts. The upload is checked like every upload and kept privately at
`companies/<company>/register-evidence/<uuid>/<uuid>.bin`; `tokens_guard_register_evidence` requires
the uploader's current preparing appointment, a PDF, PNG or JPEG, and that path. Its `kind` is
`share_register` or `asic_extract` (an import's optional copies), `authority` (the director
resolution or court order behind a grant, transfer or allotment) or `supporting` (grant terms and
acceptance, a transfer instrument, an award
agreement, a vesting event, an allotment's agreement and receipt; particulars changes made before
the one-step edit keep theirs). The
`class_rights` kind is a class-wide supporting file and requires a current personal administration
appointment instead of preparing authority.

Preparation accepts only the preparer's own upload for this company, of the right kind, whose stored
bytes still match their fingerprint, and keeps a private copy and a snapshot
(`tokens_register_evidence_snapshot`: `provided_by`, upload id, company, kind as `document_type`,
name, size, media type, SHA-256). A director resolution names the approving director; `court_order`
carries a court reference and an empty `approving_director`. Ledova verifies none of it. A staff-era
proposal keeps its staff-verified copy and reviewer and reports `providedBy: staff_verified`.

### Proposal routes and requirement codes

Each family prepares with `POST` under its `operation_id`, lists and details the proposals of
companies whose register the caller may read, serves each retained copy as an authenticated
attachment and takes the shared decision routes (what admin shows of them is in [who runs
what](../business/register.md#who-runs-what)); the subject of the shared `<subject>_decided` code is
`import`, `grant`, `transfer` or `allotment`. A particulars change
is a one-step edit with no decision routes ([particulars changes API](#particulars-changes-api)).
A legacy particulars change has no `DELETE` route and stays readable if never applied.
Beyond the
shared bindings, each preview digest binds the state named below, and each family adds its own
requirement codes:

- **Import** (`register-imports/`): for an opening correction, the current snapshot and head.
  `class_has_applied_import`; `holdings_differ` (the class already has an opening whose stored
  holdings differ); `former_member_after_opening`; `former_member_before_retention` (ceased before
  the retention cutoff); `empty_opening_required` (an empty snapshot is only for an
  unopened class, never a correction or former-member import); `document_deleted` (a row names a
  shareholder attachment deleted since an applied import listed it); `member_identity_changed` (a
  `new` member ID now exists or an `existing`/`award` choice is missing or another company's); and
  `award_recipient_identity_changed` (a copied award recipient's company, name or address no longer
  matches the award and current particulars). An opening correction adds `register_changed`,
  `mirror_snapshot_changed` (the corrected import is no longer the latest applied one), and
  `mirror_correction_activity` and `mirror_correction_member_activity` (class or company activity
  that `tokens_mirror_correction_ready` refuses).
- **Grant** (`register-grants/`): the register row, the recipient's particulars
  and the supplied company event date; for an award, the award, its vesting events and its applied
  grants. The register-state codes are `imported_register_required` (no applied import
  or no opened register), `share_limit_required` (the issued supply would reach
  2^256), `effective_date_before_latest_entry` (the supplied date precedes an existing
  effective event), `approving_director_conflict` (the director's name matches the recipient's),
  `member_reference_conflict` (a new member's id exists), `identified_company_member_required` (an
  existing member is of another company or has no recorded particulars) and
  `member_particulars_changed` (particulars differ from those captured). An award adds
  `award_chronology_changed` (the issue date precedes a later award fact or known linked issue),
  `recorded_vested_quantity_required` (more than the quantity vested by the supplied issue date,
  less earlier issued grants), `award_binding_required` (the award no longer matches the grant's
  company, class, member, terms date, terms or agreement fingerprint) and
  `award_evidence_unavailable` (its agreement or a vesting event's evidence no longer matches its
  record).
- **Transfer** (`register-transfers/`): the register row, both members'
  particulars and the supplied company event date. The grant's register-state codes, with `director_is_party` (either party) for
  `approving_director_conflict` and `share_limit_required` meaning the recipient's holding would
  reach 2^256, plus `class_transfers_restricted` (the class is not transferable) and
  `sufficient_holding_required`; `member_particulars_changed` also covers new particulars for a
  recipient who now holds shares.
- **Allotment** (`register-allotments/`): the agreement and contribution, the register row, the
  recipient's particulars and the supplied company event date. The grant's
  register-state codes and `fully_paid_company_receipt_required` (the receipt is not exactly the
  consideration in AUD).

Recording an award also refuses `imported_register_required`.

### Imports API

What an import mirrors: [bringing in existing
records](../business/register.md#bringing-in-existing-records). `POST register-imports/` prepares a
mirror opening or, with `correction_of` naming the latest applied snapshot, an opening correction.
The complete JSON request must fit the [2.5 MiB non-upload body limit](security.md#request-body-limits).
The separate limits of 10,000 current members and 10,000 former members do not guarantee that a
payload fits: names, addresses and optional allotment history all consume the same byte budget.
An oversized request is refused with 413 before preparation; no partial opening is recorded.
The schema leaves `members` and `former_members` free-form. A member row has exactly `member`,
`name`, `residential_address`, `shares`, `entered_on` and `allotments`; an allotment exactly
`allotted_on`, `shares`, `share_reference`, `certificate_reference`, `amount_paid`, `amount_unpaid`,
`fully_paid` and `beneficially_held`; a former row exactly `name`, `residential_address`, `shares`
and `ceased_on`. Shares are positive whole numbers, dates no later than `as_at`, money at most two
decimal places and names up to 255 characters; a member has 0 to 10,000 optional historical allotments,
whose quantities are independent of the current holding,
and `fully_paid` agrees with a zero `amount_unpaid`. `beneficially_held` is a boolean or explicit
JSON null for **Not recorded**; its key is required, and strings are refused. New web entries leave
it unknown, while existing answers and references remain intact. The stored row adds `amount_paid`:
new snapshots use null because optional history does not establish the current holding's paid
amount. Earlier calculated amounts and exact retries remain intact. New web draft paid/unpaid
fields normalize blank to zero before submission; the API and stored-record parser still require
valid explicit amounts on each supplied historical row. `tokens_mirror_members_valid` rechecks
the stored shape in PostgreSQL. Earlier snapshots keep their missing fields unknown.

Empty `members` and `former_members` arrays are accepted only for an unopened class with no
correction source. `tokens_empty_mirror_opening_ready` enforces that boundary
when the snapshot is prepared and the opening entry is recorded. SQL empty totals use zero;
non-empty rows keep their complete particulars validation. The unchanged decision path records
one empty OPENING, no member or position, and zero issued supply. First grants, awards and
allotments then use that applied import; no separate register mode or fabricated holder is added.

Application creates the members, any opening entry and the particulars in one transaction. It
leaves the particulars of a member with a current association as they are, records everything else,
and `tokens_validate_mirror_import` accepts those kept particulars in place of the import's, while
`tokens_guard_register_member_particulars` refuses imported particulars for such a member
([particulars from Profile](../business/member-records.md#particulars-from-profile)). An opening
correction keeps the previous snapshot, decisions and opening entry, adds the `mirror_correction`
entry and records the new particulars.

### Particulars changes API

What a change does: [changing a member's
particulars](../business/register.md#changing-a-members-particulars). `POST
register-particulars-changes/` is the whole change. Under its `operation_id` it names the
`appointment`, the `member`, the new `name` and `residential_address`, an optional `reason`, and
`expected`: the name and address the editor read, as empty strings when none are recorded. It trims
the fields and needs the caller's current appointment holding `admin`, or `prepare`, `approve` and
`apply` (otherwise not found). Under the company lock it answers 409 `register_change_conflict` when
the recorded name or address no longer equals `expected`, and 400 when it changes neither, while the
member has a current account link, or for a member past the retention period. It records one
`applied` change dated today (UTC), with the caller as
`submitted_by` and `reviewed_by`, and makes it the source of the member's particulars in the same
transaction. A retry under the same `operation_id` answers 200 with the original record; the same id
with any difference answers 409. `previous_particulars` reads the replaced name, address and as-at
date, or null.

A member with a current account link provides their own particulars instead
([particulars from Profile](../business/member-records.md#particulars-from-profile)). A profile save
(`PATCH /api/user-profiles/<uuid>/`) runs on the operator connection through `save_profile` in
[profile.py](../../backend/users/services/profile.py), which marks its transaction
([profile saves](security.md#requests-and-jobs)). When it gives `full_name` or `residential_address`,
`follow_profile` in [register_particulars.py](../../backend/tokens/services/register_particulars.py)
then brings every register the caller currently links up to the profile in the same transaction;
accepting an invitation does the same for the new link through `apply_profile`. A profile save first
locks those companies, in company order, and then the person's user row, before `narrow()` locks the
profile row: the company, person, profile order that register commands and acceptance use, so a save
waits for them rather than deadlocking, and one that waited behind an account deletion finds the
person inactive and answers 404. For each link it takes the company lock, keeps any register value
whose profile field is empty, records nothing when nothing differs, and refuses an address over
1,000 characters with 400. Otherwise it records one `applied` change dated today (UTC) with
`member_association` set, no `preparing_appointment`, no reason or evidence, and the member as
`submitted_by` and `reviewed_by`, then makes it the source of the member's particulars. The change
reads `provided_by: member`, and company readers see neither the person's account number nor their
current profile name in it: the API returns its `submittedBy` and `reviewedBy` as null, and the
company pack its `reviewer`. A check constraint keeps exactly one of `preparing_appointment` and
`member_association` on every change. Acceptance runs its association's commit check
(`SET CONSTRAINTS tokens_member_association_commit IMMEDIATE`) before the register follows the
profile, because that check compares the invitation's snapshot with the particulars the profile then
replaces. Nothing is sent to the member.

`tokens_guard_register_particulars_change` accepts only those inserts, with no evidence, today's
date and particulars that differ from the current ones. A company change needs the
`register_particulars_edit` operation, the caller's current appointment holding `admin`, or
`prepare`, `approve` and `apply`, and a member without a current association. A member's change needs the
`member_particulars_profile` operation, no appointment or reason, recorded particulars to replace,
and the caller's own current association for that company and member; each of its values must be
the caller's profile value or the one it replaces. The guard fills `previous_particulars` from
`tokens_register_particulars_snapshot` and refuses every update and delete.
`tokens_guard_register_member_particulars` writes a change's particulars only under its own
operation and principal while its `previous_particulars` still equals the member's current snapshot,
so a change applies once and only over the particulars it recorded as replaced. The service's
`expected` check under the company lock refuses an edit made over particulars the editor did not
read, and the form keeps its draft's baseline until the editor loads the current particulars after a
conflict. At commit, `tokens_check_register_particulars_edit` requires those particulars and the
editor's authority, or the member's association, to be current. Changes prepared before the one-step
edit keep their supporting copies and status; one never applied stays `submitted` and changed
nothing. Their decisions were retired with the decision table.

### Grants and transfers API

What the company does: [non-paid grants](../business/issuing-shares.md#non-paid-grants)
and [non-paid transfers](../business/register.md#non-paid-transfers-between-members). Application
rechecks every requirement and, in one transaction, records one ISSUE or TRANSFER with the company
applier as recorder, updates holdings and creates any new member and its particulars.
Direct transfers report `class_transfers_restricted` while `ShareToken.is_transferable` is false.
The flag is bound into decision previews and rechecked by the PostgreSQL readiness and deferred
decision guards, so changing it after preview or before commit cannot authorise a transfer.
`tokens_employee_award_grant_allocation` refuses at commit applied grants beyond an award's recorded
vested quantity. A transfer that empties a holding writes a `RegisterMemberCessation`. `GET
{uuid}/register/members/` lists a class's company members for these forms.

Grant and allotment reviews can send `kind: approve`, `complete_issue: true` and `apply_appointment`
to both the preview and decision endpoints. The combined preview binds both appointments and the
exact proposed issue. The server rechecks both capabilities, uses a current prior approval or records
a new one, then records the application and one ISSUE entry in the same transaction. The application
receipt includes `complete_issue: true` and `approval_appointment`. Retrying the original request
recovers that receipt. A failed application rolls back any new approval. A grant review with only
approval authority omits the combined flag. An applier can then record the approved issue separately.

Web transfer review sends `kind: approve`, `complete_transfer: true` and `apply_appointment` to
`register-transfers/{uuid}/decision-preview/` and `decide/`, alongside the normal approval
appointment and decision bindings. The preview binds both current appointments and the exact
transfer effect. The combined command reuses a still-current approval or records one, then records
the application decision and one TRANSFER entry in the same transaction. A failure rolls back every
new decision and movement. Its application receipt retains `complete_transfer: true` and
`approval_appointment`; an identical request recovers that exact receipt without duplicating the
transfer. Omitting the combined flag keeps the separate API decisions.

### Company event dates

New grants, allotments and direct transfers require an explicit `company_event_on`.
It is immutable on the proposal, part of exact retries and decision digests, and becomes the new
entry’s `effective_on`. It cannot be after today in UTC or before any existing effective entry in
the class, including its opening; an earlier fact means deleting the later entries and recording them again,
or, before the opening, correcting the copied opening.
Agreement, receipt, terms, vesting, signing and lodgement dates do not supply this date automatically.
Preparation, decision and entry creation timestamps remain actual Ledova timestamps. New particulars
and cessation/return clocks retain the actual application day, so an older company date cannot
shorten retention or put a recorded return before its exit.

Older proposals keep `company_event_on: null`; no data is backfilled. Their existing entry dates and
hashes do not establish a known company event date. Older pending proposals remain readable and
rejectable but report `company_event_date_required` before approval or application; reject and
prepare again with the missing fact. `company_event_date_in_future` refuses a future date. Existing
NULL keys are omitted from the earlier digest recipe, including nested applied award grants; stored
decisions are never rewritten. JSON access lets the canonical SQL handle null keys.
Company and member history and the pack retain the nullable company date beside ledger dates and
actual recording timestamps. Opening and compensating-correction dates retain their existing
conventions, and the register hash format is unchanged.

### Class-rights descriptions

`tokens.ClassRightsRevision` retains company-supplied structured terms, additional text and evidence
snapshots separately from holdings and legal rights. `attributes` groups voting, dividends, capital
on winding-up, transfers, conversion and redemption. An unrecorded group does not assert that a right
is absent. Nullable `effective_date` is the company's known date for the terms, not the system's
`created_at`. Earlier text-only revisions keep their original content and recording time without
invented structured values or effective dates.
The class's `class-rights/` GET is paginated newest first, with the latest `current` record and the
viewer's current personal administration appointment, if any. `idempotency_key` filters the records
for exact-request recovery without changing `current`. Reads require current company register access.

POST supplies `appointment`, `idempotency_key`, `previous_revision` (zero initially), `summary` (up
to 20,000 characters, allowed blank), `attributes`, `effective_date` and `documents` (evidence UUIDs,
default empty). `summary` remains the storage/API field for the web's single Additional terms field.
New writes also limit the combined, category-labelled group conditions and summary to 20,000 characters.
The web combines earlier group conditions with their category labels and existing summary for
reading and editing. A new web save stores that combined text in `summary` without group-condition
copies; earlier revisions and API condition fields remain supported. No text is parsed into rights
or calculations. The response includes the structured terms, effective date and retained evidence
snapshots. New web edits omit `document_reference`; earlier text remains readable in revisions and
exports, and the optional legacy request field defaults to blank.

Current personal administration and the company lock are required, including for an exact retry.
A new request appends one revision; the same actor/key and exact payload, including structured terms,
effective date and documents, recover the prior result.
Changed retries or a stale revision conflict. PostgreSQL retains the actor, name snapshot,
appointment, evidence and actual time, refuses edits/deletion, rechecks administration at commit
and prevents moving a recorded class to another company. Removing a document from the latest
record leaves earlier revisions and their files intact. The app role has no table grant;
member/public projections do not include these records.

`GET <class uuid>/class-rights-file/?revision=<revision uuid>&evidence=<evidence uuid>` requires
current register access to that exact class and a file linked to that revision, and verifies the
stored fingerprint. There is no arbitrary evidence download or shareholder association. The
company pack includes the full revision history and snapshots as
`classes/<class id>/class_rights.json`, with each unique retained file under
`documents/evidence/class-rights/<evidence uuid>.<extension>`.

The structured fields are descriptive records for reading and export. They do not change existing
share-count charts, company capabilities, transfer gates, approvals or calculations. Automated rights
rules, broader filtering/comparison interfaces and member disclosure require their own scope.

### Employee awards API

What an award is: [employee awards](../business/issuing-shares.md#employee-awards-and-vesting).
`register-awards/`, `register-award-vestings/`, `register-award-ends/` and
`register-award-vesting-reversals/` record under a retry key with no decision;
`register-grants/` with an `award` is an award's only issue path. An award records no entry, position
or supply. For a new recipient it creates their person record in the same transaction: a member and
particulars whose source is the award (`source_award`). A deferred trigger refuses an award that
commits without it. Later awards, issues and transfers then name that member with the retained
particulars. A new-member request under its ID is refused: by an award as an ID that already
identifies a member, and by an allotment, grant or transfer as `member_reference_conflict`. Awards
show the person's current particulars beside the award's own copy. Awards and vesting events are
append-only and keep their actor, appointment, operation id and creation time; identity triggers
require exact current company authority, recipient, class and agreement, or exact award, quantity,
date and evidence, and constraint triggers recheck the recording authority at commit. Concurrent events and linked grant
applications serialise the allocation check, and a failed effect rolls back whole. The tables are
operator-only.

An end states nonnegative `unvested_shares` and `vested_shares`, at least one positive; a reversal
states positive `reversed_shares` against one original vesting. Both retain a company event date,
reason, current preparing appointment, actual actor and recording time, and a fingerprinted private
copy of supporting evidence. They never edit the original award or positive vesting records.
`vested_shares` is net vesting after reversals; `issued_shares` permanently counts applied linked
grants even after transfers or ledger corrections. `ended_unvested_shares` and `ended_vested_shares`
are cumulative endings. Available vested rights are net vested less issued and ended vested;
unvested remaining is the original promise less net vested and ended unvested; remaining unissued
is the promise less issued and both endings. All quantities must stay nonnegative. Cumulative
reversals cannot exceed their referenced vesting, and cannot remove issued or ended vested rights.

New vesting, end and reversal facts, and newly applied linked grants, cannot precede the latest
accepted award fact or known linked-issue company date, or be future-dated. Earlier pending grants
must be rejected and prepared afresh; dates are never inferred or changed. Both current availability
and company-date vesting eligibility are rechecked. Historical applied unknown dates and original
receipts remain unchanged. The grant digest includes ending/reversal snapshots only when present,
so an empty history preserves retained digests. An ending or reversal must be recorded before
the approval’s actual decision time; a later fact lapses prior approval even if the quantity still fits.
The new-fact guard stamps actual immutable recording clocks, independent of company event dates.
Company readers have private fact/file endpoints; own-member reads expose the quantities, source
vesting, dates and reason without private evidence metadata.

A linked grant can set its existing `terms_evidence` to the award’s `agreement_evidence` without
another upload. Under current company preparation authority, the producer checks that exact source’s
company, kind, fingerprint and snapshot, verifies the durable award copy’s size and hash, then copies
those bytes into the grant’s own private terms file. `tokens_register_grant_terms_evidence_matches`
binds the archive branch to that award, class, recipient, terms and snapshot; it grants no general
access to another user’s uploads. Authority and any required acceptance evidence keep their uploader
checks. Existing explicit terms uploads and original preparation/decision receipts remain valid.

### External allotments API

What an allotment records: [external
allotments](../business/issuing-shares.md#external-investor-allotments). The detail nests the
agreement (`RegisterAgreement`) and receipt attestation (`RegisterContribution`), immutable retained
sources: the receipt must be an exact positive AUD amount allocated to the agreement, and both
recheck their exact allotment and recording authority at commit. Allotment decisions are append-only
and recheck authority and approval at commit. `tokens_guard_allotment_register_entry` admits an
allotment's ISSUE, and a new member or particulars, only under its exact current company
application. The guards preserve supply and one applied effect. The tables are
operator-only.

The decision preview alone adds `class_name`, `class_code` and positive `current_holders` rows with
member UUID, nullable current name and whole shares. Company, class, proposal and source locks keep
these rows, totals, requirements and the existing register-head digest in one transaction; list and
detail records do not carry this snapshot. The register head binds ownership changes to the reviewed
digest, and a later head requires another preview. Names are display particulars, not ownership or
valuation facts. Clients derive class-only ownership forecasts from this one response with exact
integer arithmetic; company-entered shares and AUD consideration remain the agreement’s facts.

### Member access API

What member access gives: [member access](../business/member-records.md#member-access). Web uses
`POST member-invitations/send-email/` with the original creation fields. It answers 201 on creation
or 200 on retry with invitation metadata and `email_delivery: accepted`, never the code. Only the
token's SHA-256 is stored; the server derives the same email token for an exact original request.
A mail failure answers 503 after recording the invitation, so retry the same operation UUID and
payload; a lost reply can send another copy of the same link. Changed retries, and attempts to email
an existing random-code invitation, are refused. Server-key rotation requires a fresh invitation
for another send; an already emailed link can still be accepted until it expires.

The email links to `/member-invitation#<token>` on the configured dashboard origin, keeping the
credential out of HTTP paths and query strings. `POST member-invitations/preview/` requires the
signed-in verified matching email before returning company, member and expiry;
`member-invitations/accept/` takes the hidden token and explicit confirmation. Opening or previewing
the link creates no association.
The unchanged `POST member-invitations/` answers 201 with a one-time `code` (43 URL-safe
characters), and a retry 200 without it.
Invitations and associations are listed to current personal `admin` appointees; `member-records/`
returns only the caller's own associations, with a `ceasedOn` only within retention, and their entry
deltas. Member history selects entries by company, class and linked member. It returns the
member's exact whole-share change and omits the underlying list of changes. The register's
member rows carry `follows_profile`, true while the member has a current association, without
naming the account. Accepting brings the register up to the person's profile
([particulars changes API](#particulars-changes-api)).

Fresh migrations install the association and the invitation and revocation records with RLS forced
and no application-role grants. Invitations and revocations are append-only, except that a current
administrator can delete an invitation that was never accepted, through an `invitation` receipt. Their guards require current company administration and
one exact recorded member and recipient for an invitation; the exact invited recipient, current
source and an owned account for acceptance; and exact current company revocation to end an
association. Constraint triggers recheck identity and authority at commit. The current schema has no
member change-request or certificate-request records
([decision](../decisions.md#member-invitations-and-account-association),
[register outputs](../decisions.md#register-outputs)).

### Operator transaction boundary

The operator connection is trusted to execute bounded register commands. Grants, transfers,
allotments and member access keep their authority constraints deferred and recheck current decision
and approval authority at commit. A direct operator SQL caller can force them early with `SET
CONSTRAINTS ... IMMEDIATE`, so a valid effect checked before an appointment expires can commit after
it. Statement-time checks still require genuine current appointments, approval and an exact effect,
and no HTTP route exposes SQL or constraint-mode control: the commit-time guarantee covers the
bounded command, not arbitrary operator transaction control.

Director-party comparison in the API and services uses Python's Unicode casefold and whitespace
normalisation; the PostgreSQL 16 guard uses lowercase and whitespace normalisation, which is
narrower: `Straße Example` and `STRASSE EXAMPLE` compare equal in the service and unequal in SQL.
The customer command refuses that conflict; arbitrary operator SQL does not get the full Unicode
comparison.

## Reads and exports

### Register read routes

The reads under `/api/v1/tokens/` are `register/` (classes whose register the caller may read),
`{uuid}/holders/` (the stored register with its former members and their as-at time),
`{uuid}/register/entries/` (newest first; repeat `entry` to read chosen entries, or give `member` to
read one member's entries) and `{uuid}/register/members/`. They admit
`ShareToken.objects.register_readable_by`: a current appointment holding `admin`,
`read_register`, `prepare`, `approve` or `apply`. Neither company ownership, another capability,
delegation-only scope, nor staff or superuser status grants access ([who runs what](../business/register.md#who-runs-what)).

They run on the operator connection, because a members' register carries each holder's name and
residential address, which no policy admits to the principal reading it; without it the register
would print `unidentified` and blank addresses. The current-member API omits residential addresses;
former-member rows include them. An inspection copy of a register with no opening is refused with 409
`register_not_initialized`.

### Output routes

Inspection copies (`{uuid}/register/inspection-copy/`) and certificates
(`{uuid}/register/certificate/`, by `?sequence=N`) are previewed with `GET`, which answers the
source digest and a certificate's page count, and produced with `POST`, which answers the CSV or
`certificate-<symbol>-<sequence>.pdf` with `Cache-Control: private, no-store`. Both run inside a
locked company operation binding the exact current register-reading appointment before and after the
output is built; ownership and staff permission supply no output authority. The inspection source
digest is the SHA-256 of `<class id>/<register sequence>\n` followed by the base CSV bytes; the
certificate's, of `<class id>/<entry id>/<register sequence>\n` followed by the PDF bytes. A changed
source refuses with a conflict. Notice figures have no API route; staff prepare them in admin. The pack route is in [building the pack](#building-and-recording-the-pack).

### Export records

Ledova keeps a fingerprint, not the file. Each output is recorded in `RegisterExport` once its bytes
are built, with the requester's id, the class, the kind, the register sequence, the current- and
former-member row counts, the time and `produced_through`: `company` for the company's pages
(inspection copies, certificates and core packs) or `admin` for platform admin
(notice figures and packs produced there), blank on records made before the route was stored; a
refused or failed output records nothing. Check constraints
require each kind's fields and refuse another kind's:

- `register_csv`: the head's sequence and the member rows exported. No longer produced since the
  plain CSV download was removed ([decision](../decisions.md#register-outputs)); earlier
  rows stay until their purge.
- `inspection_copy`: as the CSV, with the SHA-256 of the bytes served, the instruction, request
  date, recipient and late flag.
- `certificate`: the certified entry's sequence and one or two pages, with the SHA-256 and the
  instruction.
- `notice_figures`: the head's sequence and the members the period's entries changed, with the
  SHA-256, the instruction and the period's first day.
- `company_pack`: one row per class at its head, with the SHA-256 of `manifest.json`, the
  instruction and the recipient.

A trigger refuses every update. The table is operator-only: the app role has no grant, and every
route that touches it runs on the operator connection. Each output, from a company route, the
staff register outputs page or either company pack, records its row there; the rows that members'
certificate fulfilments recorded before they were removed stay. The register outputs page and the
company pack read the existing rows to list the certificates and notice figures still owed. Staff
query it in admin. The class's Inspection copies
and the company's Company pack pages list, to current register readers and administrators, only
the inspection copies and packs whose route is `company`
(`backend/tokens/services/output_history.py`). Its purge is in
[retention clocks](security.md#retention-clocks).

## Output formats

Every output reads one snapshot of the stored register through the export's own code. Days are
counted in Sydney's calendar (`STATUTORY_CALENDAR`;
[why](../business/member-records.md#inspection-copies)). Every CSV cell goes through `csv_cell`,
which prefixes an apostrophe to a value opening with a formula character, except the notice figures'
counts, entry numbers and changes, plain numbers so a negative change reads as one. Each output's
deadline is in its own business section
([inspection copies](../business/member-records.md#inspection-copies),
[certificates](../business/member-records.md#certificates),
[notice figures](../business/member-records.md#notice-figures)), and
[the due list](../business/member-records.md#the-due-list) gives the computed due dates.

### Register CSV

The register CSV, the base of every inspection copy and of each class's `register.csv` in the
[company pack](#pack-files), has three sections of different widths; read them by their headers, not by column position:

1. Current members, under a header row starting "Member ID": Member ID, Name, Residential address,
   Holder type, Class, Shares held, Percentage of issued supply (as `N%`), Balance source
   (`Stored register`), Identity source, Date entered and Amount paid (blank where not
   established).
2. Supply summary, after an empty row: Issued supply and Held by listed members.
3. Former members, after an empty row and the heading "Former members (retained under s169(7) of the
   Corporations Act)": Name, Residential address, Shares held on ceasing, Date ceased, Identity
   source and Identity recorded at.

### Inspection copy format

`prepare_inspection_copy` builds the register CSV with its header row and adds a fourth section
headed "Inspection copy under s173(3) of the Corporations Act": Requested on, Company's written
instruction, Recipient, Produced on, and "Produced more than 7 days after the request" (`yes` or
`no`).

### Certificate format

`prepare_certificate` reads one entry of the class's own register by its number, from one snapshot,
and replays holdings from the entries up to and including it ([what a certificate
shows](../business/member-records.md#what-a-certificate-shows)). A page's amount paid and unpaid are
the allotment's consideration and 0.00 only when `_fully_paid_issues`, which
`_external_amounts_paid` also reads, returns the entry: an applied AUD allotment with its exact
Issue entry, whose company-recorded receipt equals its consideration. Every other page prints Not
recorded for both. WeasyPrint renders each page from
[share_certificate.html](../../backend/tokens/templates/tokens/share_certificate.html), escaping
every value. The shared [PDF renderer](../../backend/shared/pdf.py) embeds subset fonts, uses
Pango's script shaping and installed Noto fallbacks, and fits each person's content to one A4 page.
Each page credits Ledova as the software in the footer with an inline SVG. The company
remains the issuer. A preview made with an earlier template needs refreshing before export
because the PDF bytes are part of the preview digest.
Transfers still produce at most two pages. Resource URLs are refused: the renderer accepts only the
application's escaped templates, not uploaded HTML. It is imported only when rendering is needed
([legal position 12](../legal/positions.md#12-pdf-and-font-licensing)). The file carries
no creation date or random identifier, so the same entry gives the same bytes while the register,
particulars, template, renderer dependencies and installed fonts stay the same. A generated certificate
separates its actual entry recording timestamp from the company event
date, showing Not recorded when that company fact is unknown. Retained earlier files are unchanged.

### Notice figures format

`prepare_notice_figures` reads the stored register and every issue, transfer and retained
compensating-correction (`correction`) entry effective on or after the period's first day, up to the
head; the opening and `mirror_correction` copied-opening corrections are never listed. The CSV
has four sections, each after a heading row:

1. "Figures for the company's notices of share issues and of changes to members and share
   structure": Share class, Period from, To register entry (the head's sequence), Company's written
   instruction and Produced on.
2. "Entries in the period": Entry, Kind, Register entry date, Company event date, Recorded at,
   Corrects entry, Member ID, Name, Shares (the signed change) and Amount paid, a row for each member an entry changed, in entry order.
3. "Class at the register head": Issued supply, Members holding shares and Total amount paid.
4. "Members changed in the period, at the register head": Member ID, Name, Residential address,
   Shares held (0 for a member who no longer holds any) and Amount paid, in member-id order.

Unknown company dates read `not recorded`; their retained ledger dates remain the period selector,
not an inferred legal-event date. The report does not reconstruct missing history.

An issue row's amount paid is the consideration of the fully paid external allotment that recorded
it, when `_fully_paid_issues` returns its entry, even after a retained compensating correction reverses
it; any other
issue row reads the literal `not recorded`. A member's amount paid is the register's own and reads
`not recorded` where not established exactly ([what the figures
contain](../business/member-records.md#what-the-figures-contain)).

### Outputs due computation

`outputs_due` reads, in one snapshot, the issue and transfer entries no retained compensating
correction has reversed. An
entry is `certified` when a `certificate` export of its class has the entry's sequence as its
`register_sequence`, and `noticed` when a `notice_figures` export of its class has `period_from` on
or before the entry's `effective_on` and `register_sequence` at or after the entry's. A
company-recorded transfer is dated from the applied `RegisterTransfer.lodged_on` and any other
transfer entry from its `effective_on`, both through `months_after`. It sorts
by due date, company name, class symbol and sequence, with unknown deadlines last, and compares
known due dates with today in
`STATUTORY_CALENDAR`, and stores and records nothing. Given a company it reads only that company's
entries. New company-dated issue certificates use two calendar months from the supplied date;
notice figures use 28 days from that date. A retained source without a company date has no
invented event-based deadline: `due_on` and `overdue` are NULL. A direct-transfer certificate still
uses its separately known lodgement date. The admin due page
calls it without one ([the due
list](../business/member-records.md#the-due-list)).

## Company pack format

What the pack is for, who produces it, what it carries and what never leaves, and why: [the company
pack](../business/member-records.md#the-company-pack) and its
[decision](../decisions.md#register-outputs). What each file holds, and how a reader checks it, is
written for the recipient in the pack's README, rendered from
[company_pack_readme.md](../../backend/tokens/templates/tokens/company_pack_readme.md); this part
covers how the builder produces and guards it.

### Building and recording the pack

One builder, `_build_company_pack` in
[company_pack.py](../../backend/tokens/services/company_pack.py), serves the company's `POST
/api/v1/companies/{uuid}/pack/` (`prepare_company_pack` in
[company_pack_outputs.py](../../backend/tokens/services/company_pack_outputs.py), core packs only)
and the staff row action on **Company packs**, a `Company` proxy that only creates permissions
(`produce_company_pack`, from [companies/admin/pack.py](../../backend/companies/admin/pack.py), the
broader retained scope, needing `companies.change_companypack` and
`companies.view_companypack`).

The company route must run outside an existing transaction. It binds the exact current `admin`
appointment in one durable transaction, builds the pack, then in a second rechecks the appointment,
locks every captured class row, records the export and rechecks the appointment again.
`_require_core_contents` refuses the whole pack, rather than omitting records, when the snapshot
holds anything outside the [core
scope](../business/member-records.md#producing-a-core-pack): each class must have an applied
import.

The builder reads every record, the company row included, in the register outputs' one
repeatable-read snapshot on the operator connection. Once the snapshot closes it
checks the [ceiling](#documents-and-evidence-copies), then writes the archive into a
`SpooledTemporaryFile` held in memory up to 8 MiB (`COMPANY_PACK_SPOOL_BYTES`), streaming each
stored file from private storage. It records one `company_pack` export per class, each with the
SHA-256 of `manifest.json`, only once the archive is complete. A refusal records nothing
([refusals](../business/member-records.md#recording-and-refusals)); the builder also refuses a
company decision record whose company, evidence, appointment, approval or entry binding is
inconsistent.

### Archive and manifest

The pack is a zip written by Python's `zipfile`, in path order with `manifest.json` last, because
its digests are known only once every stored file has been streamed. Each entry is deflated, dated
1980-01-01 00:00 and mode 0644, so the same records, files, request and time give the same bytes.
`manifest.json` names the format `ledova-company-pack` and version `4`, the company, the snapshot's
as-at time, the instruction and recipient, each class's head, and every other file's path, size
and SHA-256, so the recorded digest of `manifest.json` fixes every file even when
they are zipped again. The file list is open: adding a file keeps the version, and changing what an
existing file means changes it. Version 4 newly generated packs omit `source.legacy_owner` from
appointments in `company_mandates.json`, the `corrections` collection from `company_mandates.json`
and each class's `authority.json`, and the `decisions` key from particulars changes in
`particulars_changes.json` and `company_mandates.json`. Those removals landed separately while
version 3 was current, so a version 3 archive may contain any combination of them, and optionally
`documents/evidence/registercorrection/` copies. Recognise a version 3 variant from the keys present
in its files, not from its manifest version or a release date, and do not assume which variants were
distributed. Versions 3 and 4 share the same manifest structure, path ordering, digest rules and
register hash recipe, so the same checks verify either; already-produced packs keep their recorded
version and digest and are never rewritten. For earlier formats, see the
[pack format history](https://github.com/Ledova/ledova/blob/63a3da7cd91950ca151da9a861d779080d7aa2a9/docs/engineering/records.md#archive-and-manifest).

JSON files are UTF-8 with sorted keys, a two-space indent and non-ASCII text as written; times are
ISO 8601 in UTC, and share quantities and supplies whole-number strings. The JSON writer refuses any
value it does not know how to write, bytes included. Class folders are named by class id, as symbols
are unique within a company only as written. Text the company or staff supplied (names, symbols, the
instruction, the recipient) reaches the README through the `md` filter in
[company_pack_text.py](../../backend/tokens/templatetags/company_pack_text.py), which turns control
and line-breaking characters into spaces, trims the ends, backslash-escapes characters Markdown or
HTML would read as structure and escapes a leading list marker, so a value cannot add a heading,
table column, link or tag. Values Ledova produces are left as they are, and the JSON files and
`register.csv` carry every value as stored.

### Pack files

- `README.md`, `manifest.json`, `company.json`, `particulars_changes.json`,
  `company_mandates.json` ([decision records](#company-decision-records)), `member_documents.json`
  and `class_documents.json`.
- New packs include `ledova.png` for the README. The manifest covers this artwork separately
  from the company's evidence. Earlier packs can lack the image.
- `documents/evidence/<record kind>/<record id>.<extension>`: the retained copy behind each
  authority or decision record; `documents/evidence/<record kind>-<source>/<record id>.<extension>`
  a record's second source (an import's `asic` extract, a grant's `terms` and `acceptance`, a
  transfer's `instrument`). Member documents are under `documents/evidence/shareholders/` and class
  documents under `documents/evidence/class-rights/`, named by their evidence id.
- `classes/<class id>/`: `class.json`, `class_details_history.json`, `class_rights.json`,
  `register.csv` (from the export's own code, with no export record, absent while the register has
  no opening), `entries.json` (with each entry's `preimage`), `authority.json` (the class's imports), `former_members.json` and `due.json` (the class's rows of
  `outputs_due(company=company)`).

The record kind in an evidence path is the lowercase model name (`registerimport`,
`registerparticularschange`, `registeraward`, `registerawardvesting`,
`registerawardend`, `registerawardvestingreversal`, `registeragreement`, `registercontribution`,
`registerallotment`, `registergrant`, `registertransfer`), so records sharing an operation id cannot
replace each other's copy. The extension is that of the media type the snapshot recorded (`.pdf`,
`.png` or `.jpeg`; none for another type). Internal ids (user, profile and account ids),
verification fingerprints and a snapshot's company identity, storage path and owner id stay behind,
except platform account numbers in `company_mandates.json` decision and fact records
(`prepared_by_id`, `decided_by_id`, `recorded_by`, `appointee_id`), `class_details_history.json`
and `class_rights.json` (`recorded_by_id`), `member_documents.json` links (`recorded_by`) and
register-entry [preimages](#hash-preimages).

### Company decision records

`company_mandates.json`, built by
[company_pack_mandates.py](../../backend/tokens/services/company_pack_mandates.py), carries the
company decisions `imports`, `particulars_changes`, `grants`, `transfers` and
`allotments`; the company-recorded facts `awards`, `vestings`, `award_ends`, `vesting_reversals`,
`agreements` and `contributions`; and the `appointments` any of them used. A decision record
carries its company and class, preparer and `prepared_at`, `status`, `approval_decision`, reviewer,
`reviewed_at` and `rejection_reason`; except for a particulars change, a `decisions` list (each with
kind, appointment, decider, time, digest and reason), while a particulars change has no `decisions`
key; `sources` (each with the upload id as `evidence` or, for a record made before
company documents were removed, the `company_document` it relied on, which Ledova no longer holds;
fingerprint, `sha256`, name, `mime_type`, size and evidence `path`); `command` (authority, approving
director, authority reference, reason and the family's own terms); and `result` (the register entry
it produced, or an import's register sequence). Its
`provided_by` is `company`, or `legacy_staff_workflow` when no preparing appointment exists; a
particulars change a linked member made in their profile is not a company decision and is left out.
An appointment carries its appointee's name, capabilities, delegable capabilities, creation, expiry,
source (`request`, `invitation`, `declaration_version`, `declaration_text`) and any revocation; it
never carries `legacy_owner`. A fact
carries `recorded_at`, `recorded_by_name`, its preparing appointment, `sources` and `data`, with
`provided_by: company`; an award states `is_entitlement: true`, and a contribution
`company_recorded: true` and `verified_by_ledova: false`. People are named with their platform
account numbers (`prepared_by_id`, `decided_by_id`, `recorded_by`, `appointee_id`).

Every source `path` names a copy the archive carries. The history files cover imports (including
the ASIC extract) and particulars changes. The mandate builder collects the other
files as it reads each record, including grant terms and acceptance and transfer instruments.
It uses the same sections to identify the appointments to include.

### Authority records and history

[company_pack_history.py](../../backend/tokens/services/company_pack_history.py) builds the files
that record who approved what. Every query reaches the company through a foreign key or stored id,
its own or that of a class the pack read from the company, and names the company wherever the table
carries it: on the operator connection no policy narrows a read, so those joins are the pack's only
tenancy guard. An import or particulars change carries `provided_by` (`company`, or
`staff_verified` for one made before the family was company-run). A company-run record's `evidence`
names no company document: its copy is of the company's own upload, and its `document_type` is the
upload's kind. A particulars change carries `previous_particulars`, the database's snapshot of the
member's particulars it replaced (null where none were recorded, and for a change made before the
one-step edit, whose `evidence` names its supporting copy instead); one a linked member made in
their profile carries `provided_by` `member`. A change with no decision list has no `decisions` key.
`retain_until` is `FORMER_MEMBER_RETENTION_MONTHS`
(84) after the member ceased
([s169(7)](../legal/positions.md#1-section-1697-members-who-ceased-in-the-last-seven-years)).

### Documents and evidence copies

[company_pack_documents.py](../../backend/tokens/services/company_pack_documents.py) chooses the
stored files, all under `companies/<company id>/` ([private files](security.md#private-files)).

- The history and mandate builders select files from the same records they list in the pack.
  Both run within the register snapshot.
- While streaming a stored file the builder computes its size and SHA-256 and refuses the pack,
  naming the record, unless they are those its snapshot recorded.
- Before writing, the builder sums the stored files, a member or class document by the size its
  snapshot recorded and everything else by the size storage reports. Above `COMPANY_PACK_MAX_STORED_BYTES`, 256 MiB in
  [constants.py](../../backend/tokens/constants.py), it refuses, naming the total, the ceiling and
  the next step: background production, built the first time a real pack exceeds it.
- A missing or unreadable file refuses the pack, naming the record, whether it fails when its size
  is read, when opened or part-way through reading, for local files, Google Cloud Storage and S3
  alike, so it never surfaces as a server error.

### Technical limits of the pack

Limits a reader sees are in [limits of the pack](../business/member-records.md#limits-of-the-pack);
these are the builder's own. No offline consumer ships; the earlier one remains in the [10 October
tree](https://github.com/Ledova/ledova/tree/5f40e3cd896afc3f3a55a14e359224156735a417/backend/tokens/tests)
as history.

- Production near the ceiling has not been measured; a proxy in front of the backend could time out
  a large download.

## Account-data export

### Route and clients

`GET /api/user-profiles/export-data/` returns the signed-in person's own data as one JSON document
and takes no identifier. It runs on the application connection under the caller's own row-level
policies ([tenancy](security.md#tenancy-model)), and `export_account_data` in
[lifecycle.py](../../backend/users/services/lifecycle.py) selects only the caller's rows. Its bounded
Terms-receipt query uses the operator connection for that exact user; it grants no wider receipt
read to the app. Both
clients call `exportAccountData` in `@ledova/shared` and name the file `ledova-data-export-<UTC
date>.json`; the dashboard saves it from Settings, and the mobile app writes one private cache copy
bound to the session current when the export was requested and hands it to the share sheet
([document copies](mobile.md#document-view-copies)).

### Export contents

The document is `AccountExportData` in the schema: `exportedAt`, `user`, `profile`,
`account` and `termsAcceptances` (version, acknowledgement and server recording
time); the profile contains full name, address and creation time. A section with no row is `null`,
or an empty list. Not in it: notifications and register particulars.

### Why the export is not recorded

The export writes no export record and no audit row: it carries only the requester's own data and
goes only to them ([decision](../decisions.md#register-outputs)), whereas register outputs
carry other people's particulars and are recorded ([export records](#export-records)).

### Export limits

Each section is read by its own query, not in one snapshot, so a row written during an export can
appear in one section and be missing from another.

Next: [the register of members](../business/register.md), [member
records](../business/member-records.md) and
[verifying stored records](../operations/recovery.md#verifying-stored-records).
