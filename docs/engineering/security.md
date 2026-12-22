# Security model

[Engineering](README.md) · [Documentation](../README.md)

How the backend authenticates sessions, isolates tenants in PostgreSQL, stores and serves private
files, retains and purges them, and validates uploads. For engineers; the settings are in
[configuration](../operations/configuration.md), and how clients hold sessions is in
[frontend](frontend.md) and [mobile](mobile.md).

## Authentication and sessions

- `authentication.classes.HybridJWTAuthentication` is the only DRF authentication class, and
  `IsAuthenticated` the default permission.
- Account POST endpoints accept JSON request bodies only. Other content types are refused with 415
  before authentication, including actions that do not otherwise read a body. The unused DRF
  session-login route is not mounted.
- Sessions are simplejwt refresh tokens with the `token_blacklist` app. A refresh rotates and
  blacklists the token presented; `signout` revokes the authenticated access token's session,
  ignoring any supplied refresh value. Anonymous sign-out only clears cookies. There is no
  sign-out-everywhere route. Refresh and device registration recheck their session under the
  account lock, so a request admitted before a revocation cannot outlive it. Signing in again can
  register the device again. Push delivery already in flight cannot be recalled. The
  access token carries its refresh's jti (`rjti`), and every request checks that session is live,
  so revocation takes effect on the next request. An admin email or password change or account deactivation
  (`authentication/admin/user.py`), an account deletion and a signup email change (`restart-signup`;
  both in `users/services/lifecycle.py`) revoke every session; a password change
  (`authentication/views/user.py`) keeps only its own (`keep_jti`).
- A sign-in session ends at most 30 days after its original issue. Refresh keeps that signed
  `session_started_at` claim and its existing seven-day rolling lifetime; both token expiries are
  capped at the original 30-day deadline. Access and refresh reject a missing or expired bound,
  so tokens issued before this change require sign-in again when it is deployed. A fresh sign-in
  or successful email verification begins a new session; account recovery and company authority
  are unchanged.
- `X-Auth-Transport: bearer` returns the tokens in the response body and sets no cookie; without
  the header the access and refresh cookies are set (`httponly`, flags from
  `settings.AUTH_COOKIE`). The dashboard uses cookies, mobile sends the header.
- CSRF applies to the cookie transport only. A cookie-sourced POST, PUT, PATCH or DELETE runs DRF's
  `CSRFCheck`; invalid CSRF receives `403 CSRF Failed`. A Bearer request wins over an `access`
  cookie replayed beside it. The readable `csrftoken` cookie is issued by `auth/verify`, sign-in
  and email verification; the dashboard's axios client echoes it as `X-CSRFToken`.
- Sign-up verification requires the current account password and an emailed six-digit code,
  hashed at rest, expiring after ten minutes and capped at five attempts. A wrong password does
  not consume the code or verify the account. Sign-in, sign-up, a signup email change, verification
  and resend are throttled per address
  (`auth_email`, ten attempts in a rolling hour) across every backend worker: `CACHES["default"]`
  reserves each attempt atomically in Redis on Redis's clock. Successful and unsuccessful
  credential checks both count; over the limit answers 429 with `Retry-After`. The count survives
  backend restarts; Redis data loss or a cache clear resets it, and an unreachable cache answers
  503 before credentials are checked. Auth-email, password-reset and upload limits have strict atomic windows;
  other DRF rate limits count approximately. Test settings use `LocMemCache`.
- Password recovery has separate anonymous request and confirmation actions. Web and mobile can
  request the emailed link; password replacement uses the web page. A valid email
  request receives the same acknowledgement and queues the same task before account lookup; only
  an active account with a usable password receives a link, including unverified and unfinished
  accounts. Delivery runs in the existing worker, so account eligibility and provider response time do not change the request
  response. Reset requests allow five attempts per address per hour, confirmations ten per account
  per hour, and both actions share thirty attempts per IP per hour; their Redis reservations fail
  closed. These limits count attempts, not successful resets.
- The reset link uses Django's password-bound token, expires after ten minutes and carries its
  account/proof in a URL fragment. The web page removes the fragment and keeps it only in memory;
  passwords and proof are not put in browser storage. Confirmation locks and rechecks the account,
  validates the password, verifies the email, clears old verification codes, consumes the old
  proof through the password change and revokes all sessions. Sign-in, refresh, email verification
  and password changes use the same account lock;
  a password change rechecks its current password and live session before saving.
  Reset requires ordinary sign-in afterwards and preserves signup progress, standing and company authority.
- New signup passwords, password changes and emailed replacements use all configured Django
  validators with the account's email context. Existing credentials used for sign-in, verification
  or resuming signup are checked against their stored password without applying a new strength
  policy. Signup continues to disclose an already registered address as accepted by the owner
  ([decision](../decisions.md#accounts-and-sessions)).
- The Django admin uses ordinary Django sessions, not the JWT stack; company users use the client
  transport. Its session cookie uses the same Secure setting as the token and CSRF cookies.
  Authentication confers no company mandate
  ([company authority boundaries](README.md#company-authority-boundaries)).
- Share classes are read-only in the admin, including for superusers; company commands own their
  creation and changes. Only superusers may create accounts, set another user's password or edit
  email addresses, verification, staff status, superuser status, groups and direct permissions there.
  Protecting email and verification also prevents redirecting another account's password reset.
  Ordinary change-form saves preserve the locked row's current password; non-superuser saves
  also preserve its protected account fields, so an older form cannot restore those values.
  The JWT token and blacklist models have no admin pages, so stored refresh tokens and revocations
  are not exposed there.
  Staff can still change their own password with its current value; this revokes their JWT
  sessions while preserving Django's current admin session.

## Browser headers

The dashboard image's nginx ([default.conf](../../dashboard/.deployment/nginx/default.conf)) sends
these on every response, the app's `index.html` included:

- `Content-Security-Policy: frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`, so no other
  site can frame the app;
- `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`;
- a `Permissions-Policy` turning off the camera, microphone, geolocation, payment and USB, none of
  which the app uses.

Successful script, stylesheet, image and font responses are cached for a year, including unhashed
public assets. HTML and error responses are `no-store`. Missing asset and HTML files return 404;
application routes fall back to `index.html`. The `Server` header leaves out nginx's version. No
content security policy restricts scripts or styles yet.

## Tenancy model

One database serves one deployment, and PostgreSQL row-level security (RLS) enforces tenant
isolation. Customer requests and principal-bearing jobs select authority at their boundary; product
selectors keep narrower company and account rules where database read scopes are wider. The roles
below are PostgreSQL connection roles, not job titles.

### Roles and principal

| Role     | Purpose                                                                              |
| -------- | ------------------------------------------------------------------------------------ |
| App      | Customer requests and scoped jobs; owns no tables and has no `BYPASSRLS`             |
| Operator | Admin, explicit administrative jobs and bounded privileged services; has `BYPASSRLS` |
| Migrate  | Owns the schema and applies migrations                                               |

The app alias uses `CONN_MAX_AGE=0`. The principal is a session-level `app.user_id`, set after DRF
authentication by `SetsThePrincipalOnTheConnection` on the shared view bases, because middleware
cannot know a bearer user before authentication. The admin is recognised by resolved URL
configuration.

Every policy requires a non-null principal, so an unset or cleared principal reads no tenant rows.
Serving entrypoints refuse the wrong ambient alias.
Transaction-level pooling cannot preserve this principal model; use session pooling or none
([database configuration](../operations/configuration.md#row-level-security-roles)).

Transactions, queries and callbacks share the current alias through `shared.db.atomic` and
`shared.db.on_commit`, and raw cursors name `connections[alias]`: `django.db.connection` reaches
the default connection and can bypass scope
([the connection-binding gate](gates.md#the-connection-binding-gate)).

### Company rows

Company selectors admit a current personal `admin` appointment or the
bounded draft-setup exception
([authority rules](../business/companies.md#who-may-administer-a-company)) through
`app_company_administration_ids()`, which exposes only company UUIDs. `app_visible_company_ids()`
and `app_manageable_company_ids()` keep their owner terms for the share-class and register policies.
Share-class creation instead selects a current personal administrator or preparer and rechecks that
authority inside the locked register command (`backend/tokens/services/creation.py`).

App writes to Company, authority requests, appointments and invitations are denied; the actor-bound services in `companies/services/` (`administration.py`, `editing.py`,
`authority.py`, `authority_requests.py`, `team.py`) carry the
caller's principal, lock the company before the live account, profile and appointments, and check
the clock after the wait. Policies scope authority requests to their
requester, appointments to their appointee and invitations to their inviter; team reads go
through the administration check and exclude private identity, financial and authority evidence.
Register-people reads and changes check the caller's current company capability before locking
the company, then check it again under the lock. Team reads admit a current administrator before
locking; appointment revocation first admits that administrator or the appointment's own appointee.
Unavailable and missing targets have the same refusal within each of these routes.
Triggers attached in `companies/db/guards/v1/core.sql`, with functions there and in
`companies/db/guards/v1/authority.sql`, refuse any update or deletion of authority requests, withdrawals,
appointments, invitations and revocations, except when the whole company is
deleted ([company deletion](#account-closure-and-export)) or an administrator deletes an invitation
that was never accepted, and check admission, withdrawal,
acceptance and revocation, including admission making the company Active.

### Policy catalogue

[policies.py](../../backend/shared/db/policies.py) classifies every table: tenant policies and
helpers, framework and non-tenancy tables, and the operator-only tables with the reason each has
no app-role grant. Grants derive from that catalogue; unclassified tables are denied rather than
receiving blanket grants.

- Policies are per command. UPDATE `USING` is the read scope, so readable rows can be locked;
  `WITH CHECK`, INSERT and DELETE use the write scope.
- Positive ownership predicates fail closed for unknown owners. A visible child's non-nullable
  parents must also be readable, or `select_related` can remove rows that `count()` counted.
- The profile helper defines principal membership. The company helpers return UUIDs through
  fixed-search-path `SECURITY DEFINER` functions, which prevents circular company and token policy
  evaluation.
- Accounts and profiles are readable only by their owner.

Historical migrations install the frozen [v1 catalogue](../../backend/shared/db/policies_v1.py)
through [policy_sql.py](../../backend/shared/db/policy_sql.py). The current `policies.py`
starts from those definitions and can evolve independently. For a policy or privilege change,
update the current catalogue and add a [forward migration](backend.md#migrations) containing
the complete SQL for that change. Keep both historical modules unchanged.

`check_rls_catalogue` compares installed policies and helpers with the current catalogue inside a
rolled-back transaction (PostgreSQL-normalised expressions, policy roles and permissiveness, helper
properties), after migration rather than on the scoped serving connection; `check_rls_roles`
checks live connection privileges, grants and principal state. Both run in
[backend verification](testing.md#backend-verification). Neither check runs a read under the
policies. Apart from company administration, which the company setup journey exercises only on its
successful path, no automated test covers the reads the catalogue records as wider than ownership
(`READS_WIDER_THAN_OWNERSHIP`).

### Requests and jobs

`PolicyQuerysets` starts from the model manager and adds only product filtering in `narrow()`, with
no redundant Python tenancy predicate; writable foreign keys stay scoped in serializer
`get_fields()`.

A scoped task requires its principal in the enqueue contract and runs its body inside
`shared.db.acting_for(principal)`, which selects the app connection and sets the principal the
policies read; where its required recipient ID is the principal, it refuses a missing ID. Worker
ambient authority is operator: `manage.py`, which runs the worker, defaults `RLS_AMBIENT_ALIAS` to
`operator` for every command except `runserver`. A task that enters no scope therefore runs as the
operator, as `acting_for(None)` deliberately does; both suit only administrative work that acts for
no person.

Procrastinate's queue connection is separate from the task's ORM scope.
`PROCRASTINATE_DATABASE_ALIAS` selects `operator` for the global Django connector and the
worker's own connector; queue registration, scheduling, retry, completion and pruning therefore
use the operator role. `check_rls_roles` checks the setting and the worker connector's actual
login and active role. This gives the queue no company decision authority.

Producers use `shared.tasks.queue.defer` to insert jobs on their current database connection,
so an enclosing transaction commits or rolls back its rows and jobs together. Deliberate
`on_commit` callbacks capture that connection alias for their lookups and enqueue. Task names,
payloads, queue and lock defaults, and existing delays are retained. The
[connection-binding gate](gates.md#the-connection-binding-gate) refuses direct task deferrals
and separate queue connector construction outside the helper.

No automated check classifies tasks: a task's authority is the scope its body enters, and review
checks it for each new or changed task. New work needs explicit company authority and a bounded
handoff, not just a changed enqueueing UI or an omitted principal.

A Profile save is a bounded operator write. `PATCH /api/user-profiles/<uuid>/` runs on the operator
connection so that a saved full name or residential address reaches every register that currently
links the person in the same transaction
([particulars from Profile](../business/member-records.md#particulars-from-profile)). `narrow()` binds
it to the signed-in person's own locked row, and the serializer keeps the email read-only. The save
also marks its transaction with the person's ID in `app.profile_save` for the profile update alone,
and the `users_profile_save` trigger refuses a marked write to any row but the saving person's own.
Unmarked operator writes, such as the abandoned-signup purge, are unchanged. A person deleting their
own account writes on the app connection, under their own policies. The register guards accept a
member's change only through the person's own current association for that company and member,
with each value taken from their profile or kept, as an applied change over the exact current
particulars, and they refuse a company's edit of a member who has a current association
([particulars changes API](records.md#particulars-changes-api)).

## Private files

Uploaded evidence is private in every storage mode and on every instance. File
ownership and the retention clock decide who can read or remove it; no upload is served by
`/media/`, including in debug mode, and a public media URL never substitutes for an authenticated
route. A company appointment reaches only that company's register evidence and tasks, never
participants' private identity or financial evidence.

### Storage

Private `FileField`s declare `storage=private_storage` and `max_length=255`.
`PrivateMediaStorage.base_url` is null, so `.url` raises. Discovery follows the storage declaration
and alias for each adapter ([where files live](../operations/jobs-and-storage.md#private-storage)).
Stored keys end in a fresh UUID and extension, embedding no email or original filename; company
UUIDs in prefixes are pseudonymous.

| Upload                           | Storage prefix and lifecycle                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Representative authority request | `companies/<uuid>/authority-requests/`; retained with the immutable request; uncommitted-copy orphans are swept                                                                                                                                                                                                                                                                                                                                   |
| Company register decision        | `companies/<uuid>/register-evidence/` for the company's upload and a per-kind prefix for the decision's own copy: `register-imports/`, `register-particulars/`, `register-grants/`, `register-transfers/`, `register-awards/`, `register-award-vestings/`, `register-award-ends/`, `register-award-vesting-reversals/` and `register-allotments/`; both are retained with their rows; interrupted-copy orphans are swept |

### Serving

An authenticated serving action resolves the row before streaming it. Foreign and phantom customer
rows return the same 404; anonymous requests return 401. Staff read company files through admin
(`admin_file_path`, [admin row actions](backend.md#admin-row-actions)) rather than widening
customer ownership selectors; refused staff receive 403, matching the change page.

The dashboard opens a file by top-level navigation with its session cookie; mobile fetches with its
bearer client ([document view copies](mobile.md#document-view-copies)).

`stream_stored_file` serves private files as attachments with
`Cache-Control: private, no-store`. The client decides how to display a permitted
download. Admin downloads, including the company pack, also use the admin's
`never_cache` directives.

### Read audit

Register evidence downloads carry no read audit
([decision](../decisions.md#company-run-register-authority-and-evidence)).

A [company pack](records.md#documents-and-evidence-copies) carries only files stored under
`companies/`: the company's register evidence copies. Nothing else leaves in a pack.

## Deletion and retention

The single statement of each retention clock and what its purge removes and leaves.
Settings and defaults are in [configuration](../operations/configuration.md), and the job schedule
in [jobs](../operations/jobs-and-storage.md#schedule).

### Ordinary deletion and orphans

Ordinary private-file deletion runs on commit, so a rollback cannot restore a row whose bytes
are gone. The nightly orphan sweep
(`sweep_private_uploads`) removes files that interrupted writes left without rows. It reads which files
rows reference on the operator connection, whatever the process's default, and walks only
`companies/`, `documents/` and `users/` and requires 24 hours without a change to protect the
interval between file write and row commit. No current model stores files under `documents/`,
`users/` or `companies/<uuid>/documents/`; the sweep there removes orphaned files left by earlier
versions. It never deletes a file under `companies/<uuid>/publications/`
(`RETAINED_STORAGE_PATHS` in [storage.py](../../backend/shared/storage.py)), where shareholder
publications kept their documents and payment evidence: no model references them since publications
were [removed](https://github.com/Ledova/ledova/blob/e277ce0881fc5bb5359d37f0e4257f9ef1bbb3c7/docs/decisions.md#shareholder-publications-removed), and a database on the earlier
migration graph may still hold their rows. It also never deletes a file under
`companies/<uuid>/register-corrections/`, where legacy correction attachments stay:
[`tokens/0002_remove_correction_family`](../../backend/tokens/migrations/0002_remove_correction_family.py)
refuses while any correction row remains, and no current model references those files while later
code runs. New private fields must be swept or explicitly classified as retained, with a reason.

### Account closure and export

The `delete-account` action in [lifecycle.py](../../backend/users/services/lifecycle.py) requires the
current password and rechecks it, the active user and the session under the account lock. A refused
confirmation leaves the account and session intact. The web and mobile confirmation forms clear
their password when dismissed and clear account data after successful closure.

Closure replaces the sign-in email, disables the account and password, clears unused email-verification
codes and revokes sessions. It erases the personal profile, preferences, device
tokens and inbox notifications, and replaces admin log labels that name the account or show its email. Profile and account writers recheck the fresh active user under
account locks, so a late write cannot repopulate erased details. Company-first profile locking is
preserved.

Stable user, profile and account identifiers remain for protected references. Company member
particulars, associations, decisions, evidence and copied snapshots are retained separately for the
company's recorded purpose; closure neither edits them nor fabricates a company revocation.
The owner's [last-administrator closure decision](../decisions.md#companies-may-delete-what-they-record)
still applies. The separately bounded abandoned-signup sweep uses the same erasure mechanism after
its existing expiry and retained-record checks; it does not require an interactive password.

A superuser can close an [unconnected account](../operations/configuration.md#closing-an-account-that-does-not-belong)
14 days after its emailed notice ([closure.py](../../backend/users/services/closure.py)). Each company the
person owns is deleted in its own transaction, then the same erasure runs.
Staff, approved and already erased accounts are refused, as is an owner whose company has another
current administrator. If a step fails, the companies already deleted stay deleted and the account
remains, so the operator can run it again. Approving the account, withdrawing the notice or changing the sign-in email clears it.

Inactive users lose access. The [account summary](records.md#account-data-export) includes the
person's Terms receipts but is not every record companies hold about them.

Signup, on the web and in the app, submits only the full name through the shared profile hook;
birth date, phone and address are not requested or sent, including when resuming a profile that
already holds an address. Profile edits only name and address on both clients. Account-only phone,
birth date, citizenship and residence country fields were removed from the model, API, displays and
export ([decision](../decisions.md#accounts-and-sessions)). The fresh baseline creates none of
them; databases on the earlier graph may still retain their stored values and copies in backups,
support mail or earlier exports. Address supports linked member particulars and can be postal; it
is not required of every company administrator.

Company deletion is separate from account deletion. A current company administrator, or the owner
of a draft under the draft setup exception, deletes the company from Settings
([Deleting a company](../business/companies.md#deleting-a-company)). The delete is one operator
command bound to that person, the company and the `company_delete` operation. Inside one
transaction it locks the company, rechecks that person's authority and records a receipt (company,
person, appointment and transaction) whose exact-row manifest lists every company-scoped row. The
receipt's own trigger admits it only for a current administrator, or the draft owner, of that
company, or for a current superuser closing its owner's unapproved account at least 14 days after the notice. Guards admit a DELETE only for a row in that manifest, in that transaction, by that person,
and never ordinary history edits; the application role can neither read nor write receipts. Running
member notifications and any relationship outside the supported company graph refuse the delete,
which then removes nothing. Sign-ins and other companies stay.
The command builds the manifest from company-scoped queries, or for a share class from that class's
foreign-key dependants; the database checks the receipt's company, person, transaction and
authority, and does not re-derive each listed row's company, so keeping companies apart there rests
on those queries. Deleting a pending decision proposal (allotment, transfer, grant or import) or an
unaccepted invitation uses the same path with a `proposal` or `invitation` receipt: the database
admits only that one record of the company, still pending, with its decisions (and an allotment's
agreement and contribution), and requires current preparation authority for a proposal and
administration for an invitation. A legacy submitted particulars change has no delete route or
proposal receipt. Deleting a
shareholder document uses a `document` receipt: one document of the company, and at most that
document's own evidence, under current preparation authority. Foreign keys refuse evidence another
row still uses; the delete command also keeps evidence that an opening record's shareholder rows
name. Deleting a person uses a `person` receipt: the database refuses a person with any holding,
cessation, award, grant, allotment, transfer or opening record naming them, binds each listed row
to that person, requires every invitation and access record of the person to be listed, and needs
administration when any are. Deleting a register entry uses an `entry` receipt: one issue or
transfer of the company with its allotment, grant or transfer record, not reversed by a retained
compensating correction, under current preparation authority. The receipt names the entry's register,
and every listed allotment, grant or transfer, approval, agreement, receipt, cessation and detached
particulars row must belong to that entry. Only
the register's own triggers may then renumber and re-hash the later entries, recalculate positions
and the head, and clear a cessation return the entry recorded.

Files under the company's private storage prefix are removed after the database commit, and any
that fail go with the daily sweep of unreferenced uploads. Deleting a company does not erase support
mail, logs, supplier copies or retained archives, and no command disables triggers. The
[supplier assessment](../legal/positions.md#registry-only-launch-preparation) records the current
processing and copy limitations, including the 9 November support-mail and Vault verification.
Support group history and mailbox copies have no automatic age expiry or applicable Vault
retention/holds at that review; mailbox recovery and supplier deletion remain separate stages.

Versioned Terms acceptance is recorded separately in immutable operator-only
[receipts](../../backend/authentication/models/terms_acceptance.py). New signup or explicit renewal
requires the current version and acknowledgement. Existing booleans are not backfilled; historical
company Terms and appointments are preserved. Public versions remain accessible.

### Retention clocks

| Record                                                                 | Clock                                               | Purge                                                                               |
| ---------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Former members, member particulars and unbound register export records | `FORMER_MEMBER_RETENTION_DAYS`, at least 2,557 days | `purge_former_members_past_the_clock`, below                                        |
| Register decisions, uploads and copies; authority-request uploads      | No automatic expiry                                 | Deleted with their company; decisions and copies also with their share class, above |
| Uncompleted signup without protected history                           | Thirty days without signup/login activity           | `remove_old_jobs` (`purge_abandoned_signups`, up to 100 per run) erases account-only data |
| Expired JWT and Django session rows                                    | Token/session expiry                                | `remove_old_jobs` (`flushexpiredtokens`, `clearsessions`) removes expired rows          |
| Expired email-verification codes                                       | Ten minutes (`CODE_LIFETIME`)                       | `remove_old_jobs` clears the code, sent time and attempts                              |
| Successful / unsuccessful jobs                                         | Seven / thirty days                                 | `remove_old_jobs`                                                                   |
| Unreferenced private uploads                                           | At least 24 hours unchanged                         | `sweep_private_uploads`                                                             |

2,557 days is seven years including two leap days. `FORMER_MEMBER_RETENTION_DAYS` has a floor:
`retention_cutoff` raises `ImproperlyConfigured` below 2,557 days, so the floor cannot be
configured away and `0` is not a valid value. It implements the accepted, unadvised seven-year assumption for s169(7)
([legal position 1](../legal/positions.md#1-section-1697-members-who-ceased-in-the-last-seven-years)).
The daily purge removes, once past the cutoff:

- the cessation records of members who no longer hold shares, measured from the cessation date;
- imported former members, from their date ceased;
- a member's recorded particulars, from the last date the member held shares in the company;
- register export records, from the export.

The purge leaves proposal documents, decisions and identity snapshots in place.
Saved company evidence has its own record and no automatic expiry, even when no proposal
uses it. The 24-hour sweep applies to files left without a record. Every register
decision retains a private copy of the company's upload with its size, type and SHA-256, except a
one-step particulars change, which takes no upload; a particulars change also keeps its own copy of
the recorded name and residential address and, when made in one step or from a linked member's
Profile, of the particulars it replaced; and a staff-era proposal keeps its copy of the
staff-verified company document, which was itself deleted when company documents were [removed](https://github.com/Ledova/ledova/blob/e277ce0881fc5bb5359d37f0e4257f9ef1bbb3c7/docs/decisions.md#company-documents-removed). The
database refuses ordinary deletion of these rows. A current preparer or administrator can delete a
pending decision proposal (allotment, transfer, grant or import), with its decisions and its document
copies, through a `proposal` receipt; the evidence uploads stay. Only copies left by a rolled-back or interrupted preparation fall
under the orphan sweep.

The account periods and service Terms were accepted by the owner on 9 November under
[#1589](https://github.com/Ledova/ledova/issues/1589). The former-member clock implements the
company-register assumption; it does not erase older names/addresses embedded in immutable
imports, decisions or evidence. Deleting a company removes its supported company-scoped records and
current storage. Retained archives and supplier copies need their own reviewed treatment.
The live supplier and retention assessment remains a release gate. The software
alone grants no authority to use real data. The owner's
[22 December acceptance](../decisions.md#website-readiness) applies only to that website
release for Blueberry Money's own records.

## Request body limits

Non-upload requests are limited to 2,621,440 bytes (2.5 MiB), matching Django's
`DATA_UPLOAD_MAX_MEMORY_SIZE`. The ASGI gateway refuses an oversized declared body before reading
and counts actual received bytes before Django spools them, including bodies without Content-Length
and falsely small declarations. Oversized bodies receive 413 with a JSON explanation. The same
ceiling remains in JSON parsing, and its size exception also receives 413.

WSGI checks declared size and bounds reads; upstream buffering and blocked socket reads remain
the server's responsibility. The separate upload allowance and upload timeout below are unchanged.
These per-request bounds do not limit aggregate concurrent traffic.

## Upload validation

Every upload is byte-bounded, scanned by ClamAV and decoded as PDF, PNG or JPEG before permanent
storage, and its actual type must match the MIME type and extension. Encrypted or repaired PDFs,
truncated or animated images and over-budget content are refused. Original evidence bytes are
preserved; size and MIME type derive from the checked bytes. Only one file is accepted per request.

ASGI bounds request bytes and body arrival time before spooling, including chunked bodies and
falsely small declared sizes, on every resolved upload-create route. WSGI bounds size and reads but
cannot interrupt a blocked socket read, so it needs a server or proxy timeout. Pre-authentication
refusals keep the ingress limits and charge no user quota.

Authenticated attempts and file bytes consume shared Redis quotas before scanning or saving;
accepted and rejected attempts both count, and a quota rejection admits no more work. Redis Lua
reserves count and bytes atomically across processes on the server clock. Files parsed during
successful cookie CSRF authentication are charged before validation; authentication or CSRF
failures, and files refused while authentication is still parsing, have no user to charge but the
same body and file caps. A missing atomic cache implementation or unavailable Redis answers 503,
quota denial 429 with `Retry-After`. Worker restarts keep the quota; Redis data loss resets it.

The scanner client streams each file to clamd with the
[INSTREAM protocol](https://docs.clamav.net/manual/Usage/ClamdProtocol.html)
([scanner deployment](../operations/jobs-and-storage.md#malware-scanning)). An exact clean verdict
is mandatory; connection errors, malformed replies and unavailable scanning fail closed with 503.
The client runs in a child with a parent deadline that also covers DNS resolution. Detected files
return 400 and are never saved to permanent storage; there is no retained quarantine or bypass
switch. Malware scanning cannot prove arbitrary content harmless.

Each decoder or scanner child turns core dumps off and sets its address-space, CPU and file-size
limits before reading the upload, refusing to run unless each is a positive integer, so a setting
below 1 fails every upload instead of lifting a limit. The limits contain work; they are not
a security sandbox or an aggregate concurrency limit
([upload limits](../operations/jobs-and-storage.md#upload-limits)).

These controls do not retroactively certify legacy files.

Next: [backend](backend.md), [testing](testing.md),
[upload operations](../operations/jobs-and-storage.md) and
[legal retention positions](../legal/positions.md).
