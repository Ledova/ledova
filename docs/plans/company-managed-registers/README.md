# Company-managed register implementation

[Accepted plan](plan.md) · [Product](../../product.md) · [Engineering](../../engineering/README.md)

The [registry programme](https://github.com/Ledova/ledova/issues/860) is complete.
Use the business guides below for current behaviour. The original pull requests
show how the workflows began.

## Delivered increments

| Workflow | Original implementation |
| --- | --- |
| [Company authority and team](../../business/companies.md) | [#911](https://github.com/Ledova/ledova/pull/911) |
| [Opening and maintaining a register](../../business/register.md) | Through [#936](https://github.com/Ledova/ledova/pull/936) |
| [Non-paid grants](../../business/issuing-shares.md#non-paid-grants) and [transfers](../../business/register.md#non-paid-transfers-between-members) | [#937](https://github.com/Ledova/ledova/pull/937), [#938](https://github.com/Ledova/ledova/pull/938) |
| [Employee awards and vesting](../../business/issuing-shares.md#employee-awards-and-vesting) | [#973](https://github.com/Ledova/ledova/pull/973) |
| [External investor allotments](../../business/issuing-shares.md#external-investor-allotments) | [#974](https://github.com/Ledova/ledova/pull/974) |
| [Member profile](../../business/participants.md#member-profile) and [invitation](../../business/member-records.md#member-access) | [#953](https://github.com/Ledova/ledova/pull/953), [#985](https://github.com/Ledova/ledova/pull/985) |
| [Inspection copies, unsigned certificates and company packs](../../business/member-records.md#outputs-at-a-glance) | [#954](https://github.com/Ledova/ledova/pull/954), [#986](https://github.com/Ledova/ledova/pull/986) |

The [11 October walkthrough](../../operations/evidence/essential-register-2026-10-11.md)
records which journeys and outputs were verified under
[#873](https://github.com/Ledova/ledova/issues/873).

## Later refinements

- The [ownership mirror](../../decisions.md#existing-register-mirror-and-simple-setup)
  and [Ledger](../../business/register.md#the-share-class-page) bring class details,
  rights, existing shareholders and review into the same setup flow.
- [#1723](https://github.com/Ledova/ledova/issues/1723) delivered deletion of a
  company, a share class, a person without shares, a shareholder document, an
  unaccepted invitation, a pending proposal and a permitted
  [register entry](../../business/register.md#deleting-a-register-entry). The last
  administrator cannot revoke their own appointment.
- The [database-only decision](../../decisions.md#all-blockchain-code-removed)
  retired the remaining chain workflows. The [earlier implementation index](https://github.com/Ledova/ledova/blob/e1588882447a367d2df22a100db3f2863aa1f24e/docs/plans/company-managed-registers/README.md)
  preserves the full issue and PR history, including retired work.

## Remaining scope

The owner [accepted the 22 December website release](../../decisions.md#website-readiness)
for Blueberry Money's own records. The [roadmap](../../roadmap.md#remaining-work)
tracks the remaining iOS release under [#1590](https://github.com/Ledova/ledova/issues/1590).
Check the [open issues](https://github.com/Ledova/ledova/issues) for current claims
and dependencies before starting work.
