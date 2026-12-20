# Testing and review

[Engineering](README.md) · [Documentation](../README.md)

How a change shows that it works, for anyone changing code or documentation; each mechanical
check is described in [gates](gates.md).

- [Test policy](#test-policy)
- [Commands](#commands)
- [Backend verification](#backend-verification)
- [Client suites](#client-suites)
- [CI](#ci)
- [Preflight](#preflight)
- [Documents against code](#documents-against-code)

## Test policy

Under the [19 December owner decision](../decisions.md#tests-within-a-ci-time-budget-and-fresh-migrations),
CI time is the limit on the suites, not a count of cases. Test the worst failures and each
delivered core journey, and prefer small, focused cases that each check one behaviour, so that a
failure names what broke. Do not grow an existing case to avoid adding a new one. Delete tests,
fixtures and helpers that no longer guard anything. Documentation-only changes need no tests
mirroring their text.

The [CI time budget gate](gates.md#the-ci-time-budget-gate) stops and fails a CI step that overruns
its budget. When a suite nears its budget, make slow cases faster or remove low-value ones; raising
a budget needs the owner's approval in the same PR.

The per-case time limits are binding: 15 seconds for a Dashboard or mobile case. A case that
nears its limit in CI loses checks or is made faster; the limit is not raised.

One account-recovery case guards password-bound email verification, configured strength
checks for fresh passwords, existing-credential signup resume and unverified-account recovery
that keeps the draft and profile while invalidating old proofs and sessions. The mobile
verification case drives the current-password field, refusal, emailed recovery and successful
verification without persisting the password.
One request-body case checks early and streamed ASGI bounds, bounded WSGI reads, the unchanged
upload allowance and timeout, and the API's 413 response for Django's size exception.
One command-boundary case refuses synthetic opening loads before database access when debugging
is off, while allowing read-only verification and the development dispatch path.
One push-delivery case keeps the inbox and registered device while default-disabled delivery
makes no Expo call; an enabled control sends only the new notification through a mocked transport.
Two admin cases guard register and account authority, and target-only session revocation after
password changes and deactivation, including reactivation without reviving old sessions.
Company deletion keeps two methods and two runtime-role rows for tenant preservation, file removal,
a failed class delete's rollback and privileged-boundary refusals; the first also deletes a pending
proposal and both kinds of unaccepted invitation, refuses an applied proposal and an accepted
invitation, has the database refuse a proposal receipt listing another proposal's decision, deletes
a shareholder document with its unshared evidence and file, deletes a person without shares while
refusing a shareholder, at the API and in the database, and deletes register entries: a middle entry
re-links the later ones, a transfer goes with the cessation it recorded, an issue still needed by a
later transfer is refused with that transfer named, and the database refuses an entry receipt
listing another entry's record.

The session-lifetime case follows one sign-in through successive refreshes to its 30-day
deadline, checks both token expiries and retained token metadata, refuses older unbounded
tokens and expiry bypasses, and confirms that a fresh sign-in starts a new session.

| Suite               | Essential coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend, PostgreSQL | Core API happy paths, tenant isolation, company authority, ownership totals and issuance idempotency, one fake-scanner refusal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Dashboard unit      | Main pages, sign-in, core flows and the particulars edit's conflict baseline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Playwright smoke    | Core browser journeys and route wiring                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Mobile Jest         | App start, sign-in, individual and company signup completion with authority blocks, member records, company access, Team, Your appointments and representative authority revocation and admission, company documents only with register access and their share-sheet handover, the Ledger, a share class's page, Issue shares, Transfer shares, Corrections, register setup, shareholders, member access and the employee scheme only with register access, class rights recorded only for the chosen class under the server's administration appointment, a shareholder document filed only for the chosen holder and class, an employee award and its vesting recorded only for the chosen person and award under preparation authority, share issues prepared, approved and recorded only for the chosen class, person and award, with approval and recording sent together for investor and award-linked issues, a non-paid transfer prepared and recorded with its approval only for the chosen class, transferor and recipient, a register entry deleted only after confirmation, and only by a preparer, the Ledger's Add only under a preparation appointment, a new class's setup prepared with the chosen class details and opening shareholder, then reviewed and confirmed together, a copied opening reviewed and confirmed under its appointments, and Bring records, Correct copied opening and the replacement sent only for the chosen class and import, no issue Prepare and no transfer, delete, setup or opening-record action with a read-only appointment, member access revoked only after confirmation, and a retried invitation acceptance |
| Shared package      | Essential shared behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Build, probe and device results before a mobile
release are separate evidence
([mobile releases](mobile-releases.md)).

One shared signup case verifies that signup, on the web and in the app, requires and saves only the
full name, without changing an address an account already holds.

## Commands

Run commands from the repository root with workspace dependencies, backend development tools and an
isolated PostgreSQL administrator connection available.

| Purpose                                           | Command                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------- |
| All ordinary CI checks before pushing             | `make preflight`                                                           |
| Source and client CI group                        | `make ci-checks`                                                           |
| Source gates and type-checks                      | `make check`                                                               |
| Unused frontend files/exports and backend modules | `make check-dead-code`                                                     |
| Lint                                              | `make lint`; `cd backend && make lint`                                     |
| Small gate controls                               | `make test-gates`                                                          |
| Client and shared tests                           | `make test`                                                                |
| PostgreSQL backend verification                   | `make backend-test`                                                        |
| Dependency advisories                             | `make audit`                                                               |
| Browser bundle and Playwright smoke               | `make build && make smoke`                                                 |
| Native builds before mobile release               | Manual [mobile native workflow](../../.github/workflows/mobile-native.yml) |

Native builds are manual, outside PR and main CI and preflight. Where dependency advisories run is
in [gates](gates.md#dependency-advisories). Correct dependency installation and PostgreSQL role
privileges are prerequisites; record setup time separately from test time.

## Backend verification

Use PostgreSQL, not SQLite: RLS, history and share-total triggers and issuance locks are part of
the actual application. `make backend-test` runs the suite, lint, dependency advisories, Django
system and migration checks, the RLS role and catalogue checks (`check_rls_roles`,
`check_rls_catalogue`, against the deployed connections and schema) and the API schema snapshot.
The command owns its scratch database and roles, preserves developer resources, and gives the
backend only `PATH`, `HOME`, locale and temporary-directory variables, a synthetic secret, local
storage and its scratch credentials, so the local `.env` file in `backend/` plays no part. It runs the suite through
Django discovery; the [runner](../../backend/shared/test_runner.py) refuses an empty suite.

The backend suite covers:

- One happy API path for each delivered core journey: sign-in, company setup and appointments,
  register and members, employee awards, investor allotments, member access, certificates and
  exports. Planned journeys need implementation first; a fixture or mock does not establish their
  delivery.
- Company A cannot read or change company B through the API or the database.
- A user without the necessary appointment cannot approve, issue or allot, and a staff account
  without the company change permission cannot change a company's status.
- Issued shares equal holdings, and a repeated request produces one issue.
- One fake-scanner test refuses infected or unscannable uploads. The ordinary suite stubs the
  scanner and cache and needs no scanner service.

The account-erasure case requires the locked account's current password and a live session, removes
unnecessary account-only data, ends access, preserves separate company records and refuses stale
writes that could recreate erased data. It retains the last administrator's ability to close an
account. The mobile and browser closure cases check cancellation, password refusal without losing
the session and successful confirmation with the exact password supplied. Both also check that
a revealed password is cleared and masked again when the user cancels and reopens the form.

Two sign-out cases guard current-session revocation, unrelated-session preservation, anonymous
cookie-only logout and real PostgreSQL serialization of sign-out everywhere with refresh, including
an overlapping single-session revocation. Global sign-out deactivates only its account's devices,
refuses stale registration and permits registration after a fresh sign-in. They establish the
controlled overlap, not load behavior or recall of a push already in flight.

Two password-recovery cases cover the queued neutral request, one-use proof, password validation,
expiry and cross-account refusal, active-account eligibility and verification on reset, quota refusal and all-session
revocation without changing company authority. The ordinary suite uses fake email delivery and
cache controls; it establishes no inbox delivery or production worker acceptance.

The company setup journey covers signup without a supporting file, initial representative
admission, which makes the company Active, and a later
checked upload of the company's own evidence, with the versioned acknowledgement and company authority checks
in that path; resuming signup
uses current administrator authority and a retained current Terms receipt without rewriting
historical permissions or declarations.
Member invitations and own records have one core journey. It also finds no certificate request
route and checks that the register follows a linked member's profile: linking and a profile save
record the member's dated changes, the company's edit is refused until the link is revoked, and the
database refuses a member's change to another member's particulars. The tenant controls include
foreign invitation and revoked association refusals. One
output case covers real company certificate PDFs, a register reader who lists no member invitations
or associations and whose access ends with their appointment, pack provenance, an empty class's rights, details history and governing documents, file integrity,
and the purge of export records after the retention floor. Two mirror cases cover complete copied
holdings and allotments, once-only opening corrections, retained earlier snapshots, a deleted
setup attachment marked unattached and refused in a later or waiting correction, stale and
incomplete requests, and refusal after later ownership or member-access activity. They exercise
the API and PostgreSQL guards; they establish no genuine legal register or source verification.
The existing class journey also covers metadata editing and class deletion, stale versions,
invalid or duplicate codes, unexpected fields, and refusal of an edit once an opening or operational
record prevents it. Deleting a class removes it with its setup reviews, decisions, register and
ownership, including a class with recorded ownership, keeps the person's recorded name and address,
and lets a preparer delete. A failed delete removes nothing. The
existing web journey also checks that a blocked Delete action displays its accessible reason.

### Real-app-login tenant cases

Keep at most five real-app-login tenant cases. They use real non-bypassing app credentials for
their API and database boundaries: a privileged fixture connection alone does not prove RLS
isolation, and ordinary `SET ROLE` fixtures are not app-login evidence.
`backend/shared/tests/test_scoped_access.py` holds them:
session and principal handling, foreign reads and writes, exact-company binding, foreign approval
and once-only issue. Exact-company binding includes class edits and deletion through real app and
operator connections, foreign-class refusals and refusal of direct app-role SQL metadata changes.
The own-profile case also checks that the operator-connection profile save, with
its serializer bypassed, cannot change another person's row. The PR description records the executed count, the scoped count and any skips.

## Client suites

The dashboard cases cover the main pages, sign-in, the guided manual company mirror journey,
individual draft add, edit and cancel, interrupted-request recovery and confirmed ownership; the
ownership dashboard case keeps the unopened-class guard. Chrome observation uses fictional records
and a local PostgreSQL app role, separate from the client mocks and from genuine company or provider
verification.

## On-demand UX walkthrough

After installing dependencies and Chromium (`npm exec -- playwright install chromium`),
run `npm run review:ux -w dashboard` from the repository root. Open the printed
local HTML file. Run `npm run review:ux -w dashboard -- <run-id>` after a change
to compare the same tasks side by side. The walkthrough creates `.cache/ux/`
inside the dashboard workspace. Keep the first run there until comparison.

The walkthrough uses the signed-in smoke fixtures and local build, with simulated
Sydney time, two phone widths and desktop Chromium. Check personal ownership,
company switching, opening dates, decision navigation and finding Add under Shareholders
on short and long lists. Inspect flagged views and answer each task's question
even if no view is flagged. Reproduce a problem interactively before changing the
product, then compare the result. This is a manual review aid outside the suites and
CI. Check native behaviour separately on a simulator or device.

## CI

Every pull request, merge-queue group, main and manual CI run uses the same lean checks on GitHub's Ubuntu 24.04 runners:
`Source and client checks` runs `make ci-checks` and `Backend verification` runs
`make backend-test`. These execution jobs use an explicit OS release so a floating runner-label
upgrade cannot change their system dependency environment. There is no file-based routing and no self-hosted pool
([decision](../decisions.md#tests-within-a-ci-time-budget-and-fresh-migrations)). The verdict fails closed: a
failed, cancelled or missing required job is a failure, and no rerun is automatic. The
[PR metadata gate](gates.md#the-pr-metadata-gate) runs as its own workflow. The `main` ruleset
requires `Django verdict` and the gate's `PR type and issue` check
([review and merge](../../CONTRIBUTING.md#review-and-merge)). Both checks also report for merge-queue groups,
and the ruleset requires GitHub's merge queue, which tests each queued PR on top of the latest `main`.

Each job's main step runs under the [CI time budget gate](gates.md#the-ci-time-budget-gate): 7
minutes for `make ci-checks` and 5 minutes for `make backend-test`, inside the jobs' 10-minute
timeouts. Record actual commands and the budget minutes CI reports rather than claiming a timing from
a focused subset.

## Preflight

`make preflight` runs the same ordinary checks as CI, except native builds. There is no change
preview or test-selection policy. Run a focused case during development when useful, then preflight
once before publication; applicable CI must still pass on the final head and again in the merge queue.

Preflight also checks local wording and the commits since `BASE` (default `origin/main`) through
the local mode of the [PR metadata gate](gates.md#the-pr-metadata-gate). Supply
`PR_TITLE_FILE` and `PR_BODY_FILE` to check the actual draft description; otherwise it checks a
draft derived from the HEAD commit, adding a `Refs` header from its title when needed. Record the
local and online boundaries separately in the PR.

## Documents against code

Independent review reads the final changed behaviour and the claims made about it, under the
[review and merge](../../CONTRIBUTING.md#review-and-merge) protocol; documentation review is in
[the documentation gate](gates.md#the-documentation-gate). Removed test names do not establish
current coverage, and product authority, privacy and ownership rules remain behaviour even where
exhaustive test permutations are retired. Record meaningful results and gaps in short, plain PR
descriptions.

Next: [gates](gates.md), [backend](backend.md),
[security model](security.md) and [contributing](../../CONTRIBUTING.md).
