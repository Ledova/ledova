# Product and functionality

[Documentation](README.md) · [Business processes](business/README.md) · [Roadmap](roadmap.md)

## Purpose

Ledova helps Australian private companies show who owns which shares, how ownership
changed and what employees have been promised. The company supplies the records and
makes the decisions. Ledova keeps a [mirror of those records](decisions.md#existing-register-mirror-and-simple-setup)
and lets people see the information they have permission to read.

The company remains responsible for its legal register, historical records, lawful access,
corporate decisions and filings. Copying records into Ledova neither issues new shares nor
establishes legal ownership.

Blueberry Money Pty Ltd operates the free registry at [ledova.io](https://ledova.io).
The [roadmap](roadmap.md) tracks the separate iOS release. Use fictional data for
[local development and demonstrations](getting-started.md#demo-data).

## Current capability boundaries

| Company task | What changes in Ledova |
| --- | --- |
| [Set up the company](business/companies.md#company-signup) | A representative declares authority at signup. The company becomes active and its administrator can appoint others. |
| [Open the ledger](business/register.md#bringing-in-existing-records) | Record a class, its optional rights and existing holdings, then confirm the opening. A genuinely new class can start empty. |
| [Record an investment](business/issuing-shares.md#external-investor-allotments) | Record the external agreement and the company's receipt of funds. Approval of the fully paid allotment records the issue. A receipt alone never adds shares. |
| [Record an employee award](business/issuing-shares.md#employee-awards-and-vesting) | Record the promise and vesting events. Only a separate approved grant adds shares to the employee's holding. |
| [Transfer shares](business/register.md#non-paid-transfers-between-members) | A non-paid transfer moves existing shares between people. The class total stays the same. |
| [Correct the record](business/register.md#changing-the-register-after-the-opening) | Correct a copied opening or delete a permitted mistaken entry under the company's authority. An entry deletion cannot leave negative holdings. |
| [Invite a member](business/member-records.md#member-access) | The recipient accepts a link to their own record. Their Profile keeps their linked name and address up to date. |
| [Prepare documents](business/member-records.md#outputs-at-a-glance) | Authorised users prepare unsigned certificates, inspection copies and company packs. The company signs and delivers certificates. |

The [Dashboard](business/README.md#the-app-at-a-glance) shows ownership by company and
class. Members see their own records. A company can share aggregate ownership with
linked members without disclosing the other shareholders' identities.

[Platform staff](business/README.md#who-does-what) run the service, handle support
and prepare certain reports on written instruction. Company decisions stay with
the company's appointees.

Ledova does not verify identities or company mandates, give investment advice, hold
assets, collect or verify payments, arrange trades or lodge filings. The register runs
entirely in PostgreSQL. See the [scope decision](decisions.md#registry-only-public-release-under-blueberry-money)
and [deferred designs](roadmap.md#deferred).

## Roles and deployment

One person can act in several capacities across companies. Selecting a company
changes the view. It grants no access.

- A **company appointee** acts within a current [appointment](business/README.md#company-capabilities)
  for that company. Owning shares or registering a company supplies no decision authority by itself.
- A **member** is a person on a company's register, with or without a Ledova account.
  A shareholder can be an investor, an employee or both.
- An **account** has one personal profile. An invitation links that account to a
  specific member record. A member link grants no administration rights.
- The **operator** runs the software. The operator configuration, database roles and
  staff tools confer no company mandate. The same [authority model](engineering/security.md#tenancy-model)
  applies to hosted and private installations.

## Terms that must stay distinct

A **share class** groups shares with company-defined rights. Its code and type do
not determine those rights or set an authorised quantity. The API retains the names
`ShareToken` for a class and `issuedSupply` for its issued shares.

An **allotment** is the company's decision to issue shares to someone. An **issue**
adds shares to the register. A **grant** is a non-paid issue. An **award** is an
entitlement that may lead to a grant. These distinctions keep ownership totals from
counting a promise or an existing holding twice.

## Privacy and portability

Company records and personal accounts have different [access and retention rules](engineering/security.md#deletion-and-retention).
A person can export [their account data](engineering/records.md#account-data-export).
A [company pack](business/member-records.md#the-company-pack) covers the register,
supporting decisions and evidence within its authorised scope.
