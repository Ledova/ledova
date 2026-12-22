# Product and technical decisions

These owner decisions govern changes to Ledova. See [current capabilities](product.md)
for what people can do, the [roadmap](roadmap.md) for work still open and the
[earlier decision log](https://github.com/Ledova/ledova/blob/e277ce0881fc5bb5359d37f0e4257f9ef1bbb3c7/docs/decisions.md)
for superseded choices, original wording and implementation history.

## Registry-only public release under Blueberry Money

Blueberry Money Pty Ltd operates ledova.io, free of charge, for
[its own share records](#who-can-use-ledovaio). On 11 December 2026 the owner
authorised the website launch and continuous customer onboarding for Australian
private companies. The 22 December decision below narrows that to people connected
with Blueberry Money. Use fictional data for development, tests and demonstrations.

### Who can use ledova.io

On 22 December 2026 the owner kept sign-up open on ledova.io and rejected invitations. The owner
checks afterwards who is connected with Blueberry Money. Only approved accounts may
[register a company](operations/configuration.md#approving-company-accounts) there, and an account that
does not belong is [emailed first, then erased](operations/configuration.md#closing-an-account-that-does-not-belong)
with any company it added. Other installations leave company registration open by default.

### Website readiness

On 22 December 2026 the owner [accepted the website as ready](https://github.com/Ledova/ledova/issues/1586)
to mirror Blueberry Money's own real share and award records. This decision applies only
to that release of ledova.io for [people connected with Blueberry Money](#who-can-use-ledovaio).
Blueberry Money continues to maintain its legal register. The [iOS release](#ios-testing-and-distribution)
needs a separate decision.

### iOS testing and distribution

On 22 December 2026 the owner decided to keep TestFlight internal and skip
the external beta for the [planned unlisted App Store release](../mobile/store/listing.md).
The manual release still requires the owner's approval and
[physical iPhone acceptance](engineering/mobile-releases.md#pre-release-device-checks).

### Terms and software rights

On 22 December 2026 the owner read and approved
[Terms version 2026-12-22](https://github.com/Ledova/ledova/issues/2964) and the matching
Privacy policy for new acceptances and company signup. They cover only Blueberry Money's
own copy at ledova.io, for people connected with it, and describe it as a mirror of company
records, not the register of members or ASIC's record. Anyone can open an
account. The owner checks afterwards who is connected with the company. Publish the
Terms and Privacy policy only with the [company approval and account closure steps](#who-can-use-ledovaio)
in place. Keep earlier versions published and preserve acceptance receipts and
declarations. Existing accounts keep their version until explicit renewal on the
web in **Settings → Account**. There is
no forced renewal, mobile renewal or renewal of completed company signup.
Coordinate releases because older clients sending an earlier version cannot
complete new signup. Server-side Expo delivery stays off by default.

Use primary sources and state assumptions in the [legal positions](legal/positions.md).
A paid opinion is not a project requirement for this scope. Neither free access
nor public source code establishes an exemption. Preserve mandatory rights and
operator obligations, including privacy, security and supplier checks.
No regulatory approval or legal recognition is claimed.

[Licence section 6](../LICENSE) gives Blueberry Money operator permission for
the copyright holder's work. Copyright, earlier grants, restrictions on other
users and separate contributor and third-party rights remain in force.

## Essential registry and development workflow priority

The [9 October 2026 priority](https://github.com/Ledova/ledova/issues/860#issuecomment-6078277168)
is accurate ownership and history, employee awards, external capital, member
access and basic outputs. Follow the [register plan](plans/company-managed-registers/plan.md)
and the [development rules](#tests-within-a-ci-time-budget-and-fresh-migrations).

Defer partly paid allotments, calls, splits, consolidations and integrated
collection. Secondary sales and AUD settlement, advanced governance and
distributions, and filing integrations are outside the roadmap. Expansion
requires an explicit owner decision and scoped plan.

### First scopes for employee awards and external capital

The 10 October 2026 decisions specify when to record newly issued shares.

- An [employee award](business/issuing-shares.md#employee-awards-and-vesting)
  promises shares. Record the agreement, schedule and evidence for each
  vesting event. Only a separate approved non-paid grant against the vested
  quantity adds shares. There is no automatic issue or employee purchase.
- For [external capital](business/issuing-shares.md#external-investor-allotments),
  record the agreement and the company's evidence of AUD received before
  approval. Keep both separate from the fully paid allotment decision and
  the single issue. Ledova neither collects funds nor verifies payment.

### All blockchain code removed

Under the 8 December 2026 decision, the register runs entirely in PostgreSQL.
The code no longer includes trading, payments, wallets, chain integration or
smart contracts. Bringing back any [earlier design](roadmap.md#deferred) needs
a new owner decision. If retained records block a migration, stop for the
owner's decision on those records. A source change authorises no live deletion.

## Company-managed registers and one product

Companies run their registers. Ledova supplies the software. Hosted and private
installations use the same product and authority rules. Companies keep their
legal register, history, lawful access arrangements, filings and corporate
decisions. They handle notices and distributions themselves.

### Company representative verification

Under the 4 October 2026 self-declaration decision, the representative declares
existing authority and accepts the Terms for the company. [Company signup](business/companies.md#company-signup)
admits the first administrator and activates the company together. A pending
request grants nothing. Drafts reserve no ACN. A conflict with a non-draft
company preserves the draft and request without partial admission.

Label company details and evidence as company-supplied. Ledova does no ABR
lookup and does not verify identity, eligibility or mandate. There is no
separate company document or activation review. Companies handle their own
checks. Only a legal duty on Ledova could justify adding fraud or impersonation
checks. Bring the source to the owner for a decision first.

Change company administrators only through existing administrators or under
court or regulator direction. Account recovery grants no company authority.
[Staff controls](business/companies.md#staff-company-controls)
confer no mandate. Suspension records a status and reason without freezing work.

### Company-run register authority and evidence

- Check the [current appointment](business/README.md#company-capabilities)
  for the company and action. An administrator may take every step. Delegates
  need the corresponding capabilities. Approvers can reject changes. Prepare,
  approve and apply each include full register access, addresses and evidence.
- One person may prepare, approve and apply. For issues and transfers, keep
  the resolution and check for [director conflicts](business/README.md#named-directors).
  At application, recheck the exact decision, evidence and authority. If the
  appointment behind the approval is no longer current, require fresh approval.
- Attribute company-stated totals and private, fingerprinted copies to their
  source. Saved company evidence has no automatic expiry, even if unused. Evidence
  downloads have no read audit. Enforce [tenant isolation](engineering/security.md#tenancy-model)
  at the API and database. Apply each change atomically and recover the original
  request after an uncertain reply. A retry must never duplicate the effect.

### Existing register mirror and simple setup

[Open the register](business/register.md#opening-a-register) from existing
company records once, with their dates and paid and unpaid amounts. Copying
holdings neither establishes legal ownership nor issues shares. A new class
can open empty. A [share class](business/issuing-shares.md#share-classes)
has no stated authorised quantity and its type implies no rights. Use whole
shares and preserve the issued total across transfers.
Corrections to a copied opening retain the earlier snapshots and cannot
overwrite subsequent activity. Any future document extraction must leave
values open to manual review and correction before confirmation.

### Member invitations and account association

A [member invitation](business/member-records.md#member-access) links one member
to the intended signed-in recipient after verified email and explicit acceptance.
A link gives access to the member's permitted records and no company authority.
Linked registers use the member's Profile name and address. For others, an
administrator or a delegate holding prepare, approve and apply in one
appointment can edit both in one audited step. No document is required and a
reason is optional. Record who changed what and when, including earlier particulars.
Ledova handles no member change requests.

### Register outputs

[Register readers](business/member-records.md#outputs-at-a-glance) prepare
inspection copies and unsigned certificates. There is no standalone register
CSV download. Members ask the company directly for certificates. The company
signs and delivers them. Keep output fingerprints and provenance, without
storing the generated files. Company lists show only company-produced outputs.

Administrators prepare the core [company pack](business/member-records.md#the-company-pack).
Staff prepare notice figures and broader packs on written company instruction
with a named recipient for the pack.
A document compelling disclosure can also authorise a broader pack. Preserve
the pack's privacy limits and the owner's grant in its README.

> The company, and a provider it names in writing, may use the records in this pack to operate and move the company's own register.

The separate [account export](engineering/records.md#account-data-export)
goes only to the requester and creates no register output record.

### Companies may delete what they record

After one confirmation, current company authority permits irreversible deletion
within the [deletion and retention rules](engineering/security.md#deletion-and-retention).
An administrator may delete the company, as may its draft owner under the
[draft exception](business/companies.md#the-draft-setup-exception). Deleting a
share class removes all its records. Individual deletions cover eligible people without
shares, shareholder documents, unaccepted invitations and pending proposals.

[Entry deletion](business/register.md#deleting-a-register-entry) covers issues and
transfers. Refuse negative balances. An opening stays with its class. Correct a
copied opening through its own workflow. The company remains responsible for
keeping its legal records, including after deletion.

Keep deletion receipts indefinitely. Personal accounts and their Terms receipts
survive company deletion. Follow the [retention clocks](engineering/security.md#retention-clocks)
and review [supplier and retained copies](legal/positions.md#registry-only-launch-preparation)
separately. The sole administrator cannot revoke their own appointment but may
close their account, leaving the company without an administrator.

## Accounts and sessions

[Email verification](engineering/security.md#authentication-and-sessions)
requires the current password and emailed code. Signup discloses an already
registered address. Validate new and replacement passwords with account context.
Existing credentials work until replaced. [Changing email during signup](business/participants.md#going-back-and-changing-your-email)
requires the password and starts verification again on the same account,
keeping the draft company. Recovery can verify an unfinished account. It clears
old proofs and sessions and requires sign-in again while preserving progress
and company authority.

Refresh tokens renew for seven days but never beyond 30 days from sign-in.
Signing out everywhere also disables push registrations. [Account closure](engineering/security.md#account-closure-and-export)
requires the current password and a live session. Erase account-only data and
keep separately protected company records. Editable personal details are
limited to name and address. The signup profile step asks for full name only.

## Clients and API types

Both clients compile `@ledova/shared` from source. Generate [API types](engineering/gates.md#the-api-type-drift-gate)
from the committed OpenAPI snapshot. Keep mobile native and follow the web at
phone width. Reuse the [interaction patterns](engineering/frontend-ux.md) and
remember the theme per device, defaulting to Paper. Keep register decision
lists loaded so paging cannot lose a pending recovery. Revisit as lists grow.

## Tests within a CI time budget and fresh migrations

On 19 December 2026 the owner replaced the 11 October suite caps with a
[CI time budget](engineering/gates.md#the-ci-time-budget-gate) that a script
enforces ([#2936](https://github.com/Ledova/ledova/issues/2936)). The caps
counted cases, not time, so suites stayed under them by growing very large
cases. The [test policy](engineering/testing.md#test-policy) covers the worst
failures and each delivered core journey with small, focused cases. Raising a
budget needs the owner's approval in the same PR. Never increase per-case time
limits.

Keep the fresh PostgreSQL baseline and all database safeguards. Add only
[forward migrations](engineering/backend.md#migrations). Never rewrite or delete
applied migrations. There is no older-database adoption path. A new baseline
reset or squash requires the owner's decision.

### Required CI and auto-merge on main

Follow [Contributing](../CONTRIBUTING.md#review-and-merge) and the [source gates](engineering/gates.md),
including the ban on source comments and docstrings outside allowed directives.
Run `make preflight` before pushing. Every PR runs the same checks on GitHub's
hosted runners. Reusing a self-hosted runner requires a reviewed change and
explicit host configuration. New [dependency advisories](../SECURITY.md#dependency-advisories)
fail CI. Run native builds manually before mobile release.

Use focused PRs and independent review at the merging commit. Only the reviewer
who blocked a PR can clear that block. Require green `Django verdict` and
`PR type and issue`, and land PRs through GitHub's merge queue, which runs them
on top of the latest `main`, with no bypass or direct push. The owner approved the
merge queue on 20 December 2026 ([#2949](https://github.com/Ledova/ledova/issues/2949)). Enable auto-merge only after review passes. Disable it before further
pushes and review the delta, except for a merge of `main` proven to leave the
PR's changes unchanged. Re-enable it only after the changes pass review.

### ledova.io rebuild and release authorisation

The 11 October 2026 approval covered that operation alone. Earlier approvals
grant no ongoing authority for backups, data changes or releases.
Product and legal decisions stay with the owner. Live deployment, live database
migrations or resets, any chain signing and any use of real funds each require
explicit owner direction. Keep hosting procedures and operational evidence in
private [Ledova/infra](https://github.com/Ledova/infra).
