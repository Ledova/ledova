# Working guidance

Read this file, [CONTRIBUTING.md](CONTRIBUTING.md), the
[accepted company-managed register plan](docs/plans/company-managed-registers/plan.md)
and its [implementation index](docs/plans/company-managed-registers/README.md)
when starting or resuming work, including after context compaction.

## Owner's standing instructions

- Follow the essential company-managed register scope under the
  [9 October decision](docs/decisions.md#essential-registry-and-development-workflow-priority)
  and each issue's current dependencies; the development workflow under #943 is
  complete. Check the GitHub issue and claim before each increment; preserve
  other agents' claimed work.
- Keep the design and implementation simple. Prefer existing patterns and small,
  focused changes over speculative abstractions or additional product modes.
- Deliver the essential register scope of the 9 October decision and its
  [10 October first scopes](docs/decisions.md#first-scopes-for-employee-awards-and-external-capital):
  employee awards and vesting records, externally arranged investor capital and
  company-approved allotments, accurate ownership, member access and basic
  outputs. An award is an entitlement, not issued shares. New integrated AUD
  payments, trading, advanced governance and filings are deferred. Wallets,
  trading, payments, the chain integration and the contracts were removed from
  the code under the
  [8 December decision](docs/decisions.md#all-blockchain-code-removed) (#1792);
  the register is database-only and their designs stay on planned pages.
- Tidy as each issue progresses. Remove code, imports, configuration, routes,
  tests and documentation that become obsolete when their replacement lands.
  Check references before deleting; do not leave parallel unused implementations.
- Preserve useful history, retained records and evidence, the earlier journey
  artifacts and unrelated local work. Cleanup must not discard data or weaken
  privacy, authority or execution safeguards. Database history starts with the
  fresh PostgreSQL baseline, including roles, grants, RLS policies, functions and
  triggers. Add forward migrations for later changes; never rewrite or delete
  applied migration files. There is no older-database adoption path. A new baseline
  reset or squash needs the owner's decision; live migrations and resets need
  the owner's explicit direction. Follow the
  [migration rules](docs/engineering/backend.md#migrations).
- Update documentation to describe what is actually delivered, keeping planned
  capabilities distinct from current behaviour.
- Test the worst failures and each delivered core journey with small, focused
  cases under the [test policy](docs/engineering/testing.md#test-policy). There
  are no case caps: CI time is the limit, enforced by the
  [CI time budget gate](docs/engineering/gates.md#the-ci-time-budget-gate).
  Raising a budget needs the owner's approval in the same PR.
- Run `make preflight` before pushing. Every PR runs the same lean checks on
  GitHub's runners; native Android/iOS builds are manual before a mobile
  release ([CI](docs/engineering/testing.md#ci)).
- Use focused pull requests, independent review at the merging commit, and green
  required CI; the merge queue lands a reviewed PR once its checks pass on top of
  the latest main. Do not push directly to main.

The owner has authorised implementation, routine cleanup, and the repository's
review-and-merge workflow without repeated permission requests. Live deployment,
live database migrations, and any chain signing or use of real funds require the
owner's explicit direction under CONTRIBUTING.md.

Hosting and deployment procedures are maintained only in the private `Ledova/infra` repository.
This repository keeps product code, local development, builds, image publication and software
reference documentation.
