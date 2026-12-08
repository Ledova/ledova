# Contributing to Ledova

How to set up, what the gates are, and what a pull request has to look like.

[AGENTS.md](AGENTS.md) records the owner's standing implementation and cleanup
instructions for assistants resuming work on this repository.

Ledova is an early-stage, experimental, unaudited, testnet-only reference
implementation, so contributions that make it more correct, more secure, better
tested and better documented are especially welcome. Please read this whole page
before opening your first pull request.

## Ground rules

- **Testnet and synthetic data only.** Never contribute code, configuration,
  tests or docs that assume real funds, real securities, real personal data or a
  mainnet deployment target. Example phone numbers are ones that
  [ACMA reserves for creative works](https://www.acma.gov.au/phone-numbers-use-tv-shows-films-and-creative-works),
  such as 0491 570 156. Example email addresses use a reserved domain, such as
  example.com or a .test name; the demo sign-ins are the exception, at the
  owner's ledova.io and blueberry.money. The chain guards that fail closed on
  unsupported chain ids are intentional; do not weaken them.
- **No secrets, ever.** No `.env` files, private keys, seed phrases, API tokens,
  real personal data or internal infrastructure identifiers. Only `.env.example`
  templates with blank values belong in the repository.
- **The product is registry-only.** Trading and payments have left the code, and
  new wallet changes and chain execution are unavailable, including through direct
  APIs and background jobs. Retained records and receipt reconciliation keep their safeguards.
  See the [capability boundaries](docs/product.md#current-capability-boundaries).
- Be respectful and constructive. Assume good faith.
  See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Where to start

- Issues are tracked on GitHub, not in this repository. Browse the
  [open issues](https://github.com/Ledova/ledova/issues).
  [Programme #860](https://github.com/Ledova/ledova/issues/860) and the
  [9 October decision](docs/decisions.md#essential-registry-and-development-workflow-priority)
  set the scope and order of the remaining work; reuse those issues and respect
  other agents' claims.
- Every work item, including owner-requested changes, is tracked in a GitHub
  issue. Reuse an existing issue when its scope fits; otherwise create one before
  implementation.
- Keep issues concise: the problem or context, intended outcome, and short
  completion checks. The assistant may open, update and triage issues without a
  separate approval step.
- Link pull requests to their issues and close an issue only when its work is
  complete. Record distinct problems discovered along the way in follow-up
  issues, checking for an existing issue first.
- Company appointments authorise register decisions; platform staff permissions
  do not. Document accepted scope separately from current behaviour.

## Development setup

Follow [local setup](docs/getting-started.md), then the
[engineering standards](docs/engineering/README.md) and
[testing guide](docs/engineering/testing.md). Native builds have their own
[mobile guide](docs/engineering/mobile-releases.md).

## Making changes

1. Branch from `main` (`fix/whitelist-check`, `codex/quickstart`). Contributors
   without repository write access use a fork.
2. Keep pull requests small and focused: one logical change each.
3. Follow the [minimum-test policy and binding suite caps](docs/engineering/testing.md):
   tests only for the worst failures and one happy path per delivered core
   journey, replacing an existing case when a suite is full. There is no
   mandatory test for every change, and documentation-only changes need no
   tests mirroring their text.
4. Follow the coding rules in
   [engineering standards](docs/engineering/README.md#principles). The one that
   surprises people most: **source carries no comments and no docstrings**. Only
   the closed list of functional directives the tooling reads is allowed, and
   `make check-comments` fails on anything else. Configuration and
   documentation files keep their comments.
5. Write a clear pull request description: what changed, why, and how you
   verified it. Follow the title and issue-reference format below.

Database changes follow the existing [migration rules](docs/engineering/backend.md#migrations).

### Pull request titles and issue ownership

Every PR, including Dependabot and other automated PRs, has one owning issue in
this repository. Use `type(#issue): description` for its title, for example
`feat(#123): add portfolio export`, `fix(#124): reject expired signatures`, or
`deps(#518): update site dependencies`.

| Type       | Change                        |
| ---------- | ----------------------------- |
| `feat`     | New feature                   |
| `fix`      | Bug fix                       |
| `refactor` | Internal restructuring        |
| `perf`     | Performance improvement       |
| `docs`     | Documentation                 |
| `test`     | Tests or test tooling         |
| `build`    | Build tooling or packaging    |
| `ci`       | Continuous integration        |
| `deps`     | Dependency updates            |
| `chore`    | Other maintenance             |
| `revert`   | Reversal of a previous change |

Start the body with `Refs #issue` on its own line, matching the title. Use
`Closes #issue` instead only when this PR completes the entire issue. For several
PRs sharing an issue, keep the remaining work listed there and reserve `Closes`
for the final one. A PR number or an upstream dependency's issue is not an owning
issue in this repository. Additional related issues can be linked in the body.

An automated PR arrives as a proposal. During triage, reuse an issue whose scope
fits or create a focused one, then correct its title and body before review and
merge. Bots have no exemption and do not create tracking issues automatically.
Recheck metadata after a bot refreshes its PR. The
[PR metadata gate](docs/engineering/gates.md#the-pr-metadata-gate) verifies the format, the
referenced issue and that a `Refs` PR's title, body, sidebar and commit messages
close no issue; reviewers establish that the issue actually owns the work.

## Review and merge

The owner and assistant work as a small team. Within agreed work, the assistant
may choose implementation details, branches and task-specific delegation, and
carry changes through testing, pull requests and merge without repeated owner
permission. This applies to all engineering paths, including authentication,
wallets and payments.

Reviews are recorded on the PR rather than enforced by GitHub. A ruleset on `main`
requires the `Django verdict` and `PR type and issue` checks to pass on a branch up
to date with `main`, so a pull request whose independent review has passed can be
left to GitHub's auto-merge, which lands it once that CI is green
([decision](docs/decisions.md#required-ci-and-auto-merge-on-main)). Auto-merge
stays on across later pushes, so turn it off before pushing anything other than a
merge of `main` whose own changes are shown unchanged (for example, by matching
patch-ids), and turn it on again only after the delta's review passes.

1. **Everything lands through a pull request.** Nothing is pushed to `main`
   directly, documentation included.
2. **The author records what they checked** in the description before asking for
   review: the commands run and their results, what could not be reproduced, and
   what was deliberately not checked. An unstated gap reads as a checked one.
   For suite changes, include before/after executed-case counts and the replaced
   cases or explicit owner approval for a cap increase.
3. **One independent review, at the commit that will merge.** The reviewer is
   another human or agent, not the author. A PR comment recording the reviewer's
   identity, verdict and head SHA is sufficient; a separate GitHub account or
   formal GitHub approval is not required by project policy. If the branch
   moves, either show the content is unchanged or have the delta read. The
   reviewer states the depth of the read and what it left out, because an
   approval must not imply a read that did not occur, and reads both intentions
   behind any conflict. Review verifies suite counts and any replacement or
   owner-approved cap change against the binding limits.
   Blocking is ordinary, and a block stands until its author clears it on that
   pull request; a later passing review from someone else does not lift it.
4. **Required CI green, on a branch up to date with `main`.** Green on the branch
   and green on `main` separately do not establish that the two are green
   together. The ruleset enforces this: a branch that falls behind waits until
   `main` is merged into it.
5. **Product and legal decisions remain the repository owner's.** Live
   deployment, live database migrations, signer activation and real-funds use
   also require the owner's explicit direction. The current operational
   authorisations for ledova.io are recorded in the
   [11 October release decision](docs/decisions.md#ledovaio-rebuild-and-release-authorisation).

How to establish that a change does what it claims is a separate question, and is
in [testing and review](docs/engineering/testing.md).

## Gates

Run the checks appropriate to the change before opening a pull request.
The [gate inventory](docs/engineering/gates.md#every-gate-and-where-its-rule-is-written)
owns source rules, commands and CI coverage. The
[testing guide](docs/engineering/testing.md#commands) owns the command table
and the rule of focused checks while developing and the applicable required CI
once on the merging head.

## Reporting security issues

Report vulnerabilities privately as [SECURITY.md](SECURITY.md) describes,
never in a public issue.

## Licensing of contributions

By submitting a contribution you agree that it is licensed under the project's
[Ledova Noncommercial License 1.0](LICENSE) and that you have the right to submit
it under that license. Noncommercial forks, local testing and pull requests for
the permitted purposes are welcome. Keep the license and copyright notices and
identify your modifications when sharing your fork.

You retain copyright in your contribution. Submission does not assign it to the
maintainer or grant a separate commercial license. Commercial use of contributed
material requires the relevant contributor's separate written permission; the
maintainer must obtain that permission before including it in a commercial
offering or granting commercial rights to others.

Ledova is source-available, not open source in the OSI sense. The full terms are
in [LICENSE](LICENSE), with a summary in
[README.md](README.md#ownership-and-license).

Ledova makes no claim of regulatory compliance or legal recognition.
Contributions are volunteered on that basis.
