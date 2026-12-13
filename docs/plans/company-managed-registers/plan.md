# Company-managed registers

[Implementation index](README.md) · [Current capabilities](../../product.md) · [Owner decisions](../../decisions.md#company-managed-registers-and-one-product)

## Decision

**Companies run their own registers. Ledova supplies the software.** The owner
accepted [one product](../../decisions.md#company-managed-registers-and-one-product)
on 3 October 2026 and [prioritised the essential registry](../../decisions.md#essential-registry-and-development-workflow-priority)
on 9 October. The same company authority rules apply to private installations.

Ledova keeps a [mirror of the company's records](../../decisions.md#existing-register-mirror-and-simple-setup).
The company maintains the legal register, historical records, access arrangements
and filings. Normal register work must be possible without a Ledova staff action,
a database edit or a privileged account.

## What changes ownership in the mirror

```mermaid
flowchart TD
    A[Existing company records] --> B[Confirm opening balances]
    B --> L[Company ledger]
    C[External agreement and receipt] --> D[Approved investor issue]
    D --> L
    E[Employee award] --> F[Recorded vesting]
    F --> G[Separately approved grant]
    G --> L
    H[Approved transfer] -->|Move existing shares| L
    L --> M[Member view]
    L --> O[Certificates and exports]
```

- An opening copies existing holdings once. A new class with no issued shares can
  open empty. Recording a class or its rights does not itself create shares.
- Keep an [external investment and an employee award](../../decisions.md#first-scopes-for-employee-awards-and-external-capital)
  distinct from an issue. A receipt records what the company says it received.
  Neither a receipt, an award nor vesting adds to the issued total.
- A transfer changes the holders and preserves the issued total. Correct a copied
  opening through its own workflow. Follow the [company deletion decision](../../decisions.md#companies-may-delete-what-they-record)
  for mistaken entries and dependent records.

## Responsibility and company access

### Representative verification

The [initial representative declares authority](../../decisions.md#company-representative-verification)
at signup. The company [becomes active](../../decisions.md#company-representative-verification)
on completion. Company information is supplied by the company. Ledova performs
neither [representative identity checks](../../decisions.md#company-representative-verification)
nor [ABR lookups](../../decisions.md#company-representative-verification).

The declaration approves no pending instruction. Other representatives receive
[scoped appointments](../../business/companies.md#what-an-appointment-records)
through the company. Administrator changes require existing administrators or
court or regulator direction. Account recovery is separate. Refer any new legal
verification obligation to the owner.

### Decisions and access

- Check the person's current appointment for the company and action. Respect
  delegation limits, expiry, revocation, director conflicts and the
  [approval rules](../../decisions.md#company-run-register-authority-and-evidence).
  Do not impose a second approver on every action.
- Identify who decided, what they authorised, the supporting evidence and the
  exact effect. Technical access to execute an instruction grants no mandate
  to approve it. Staff support and recovery must respect that boundary.
- A [member invitation](../../decisions.md#member-invitations-and-account-association)
  links a signed-in recipient to one member record. A member link, a matching
  name or a selected company confers no administrative access.

## Acceptance criteria

1. An authorised company user can complete setup, record ownership changes and
   produce permitted outputs on web and mobile. A linked member can inspect their
   own holdings and awards. Identify any exceptional staff intervention separately.
2. Reject cross-company references at the API and database boundaries, including
   references to a private file or a record in another company the user manages.
3. Recheck authority, evidence, terms and the exact instruction at execution.
   Stale, revoked, conflicting or incomplete instructions cannot take effect.
4. Apply changes atomically. Concurrent retries produce one effect and a changed
   retry conflicts. Whole-share holdings sum to the issued total. Refuse changes
   that would produce a negative balance.
5. Preserve company dates, recorded actors, evidence and output provenance within
   the applicable [retention rules](../../engineering/security.md#deletion-and-retention).
   A technical failure cannot count as completion.

The [testing guide](../../engineering/testing.md) covers verification. See the
[roadmap](../../roadmap.md) for release work and deferred designs. The
[earlier plan](https://github.com/Ledova/ledova/blob/e1588882447a367d2df22a100db3f2863aa1f24e/docs/plans/company-managed-registers/plan.md)
preserves superseded requirements, including those retired by the
[database-only decision](../../decisions.md#all-blockchain-code-removed).
