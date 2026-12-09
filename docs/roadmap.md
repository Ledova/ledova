# Roadmap

[Documentation](README.md) · [Current capabilities](product.md)

This page orients the remaining work; the
[open issues](https://github.com/Ledova/ledova/issues) are the working list.
[Programme #860](https://github.com/Ledova/ledova/issues/860) and the
[implementation index](plans/company-managed-registers/README.md) carry the
current claims and dependencies; the
[9 October decision](decisions.md#essential-registry-and-development-workflow-priority)
sets the order below. Reuse these issues rather than creating a parallel backlog.

## Shipped

The company-managed register foundation is delivered under
[#860](https://github.com/Ledova/ledova/issues/860): one registry product,
company authority, the
company-run register with imports, non-paid grants and transfers, employee
awards with recorded vesting, fully paid external allotments, members' own
Profile particulars, member-specific invitations and own records,
unsigned certificates and core packs. The
[implementation index](plans/company-managed-registers/README.md) lists each
increment with its guide and pull request. Openings from the chain, wallet links and chain actions
left the web app on 31 October 2026 ([decision](decisions.md#wallets-removed-from-the-web-app)) and
the code on 8 December 2026 ([planned](business/wallets-and-chain.md)). Members' particulars
requests were removed on 31 October 2026; members tell the company directly
([decision](decisions.md#member-particulars-requests-removed)), and since 1 November the company
changes a member's particulars in one step ([decision](decisions.md#one-step-particulars-edit)).
Since 2 November a member linked to a Ledova account keeps their own register particulars up to date
from their Profile
([decision](decisions.md#register-particulars-follow-the-linked-members-profile)).
Members' certificate requests were removed on 2 November 2026: the company prepares, signs and
delivers its certificates, and Ledova keeps each one's fingerprint
([decision](decisions.md#member-certificate-requests-removed)). Shareholder publications went the
same day: the company gives notices to its members and pays dividends itself, and Ledova keeps the
register ([decision](decisions.md#shareholder-publications-removed)). Investor eligibility, the ABR
company check and company documents went the same day: classification claims, Supporting payslips,
company eligibility decisions, registry checks and company documents with their staff verification
are gone ([decision](decisions.md#verification-limited-to-id-checks)). Identity verification, with its
providers and PEP screening, was removed on 21 November 2026
([decision](decisions.md#identity-verification-removed)).

The development workflow ([#943](https://github.com/Ledova/ledova/issues/943),
closed 11 October) now uses fresh PostgreSQL migrations, minimum test suites
with binding caps and the same lean checks on every pull request on GitHub's
runners ([testing guide](engineering/testing.md)).

Earlier platform work, recorded in the
[product alignment programme](https://github.com/Ledova/ledova/issues/645) and
its phase issues:

- Issuance on chain with whitelisted recipients, authorised caps and recovery of
  interrupted requests, removed with wallets on 8 December 2026 and now
  [planned](business/wallets-and-chain.md#share-classes-on-chain).
- Private uploads and the operator console. The investor directory, offerings,
  applications and recorded payments are now
  [planned for a later release](business/offerings.md)
  ([#1421](https://github.com/Ledova/ledova/issues/1421)).
- The authoritative stored register ([#647](https://github.com/Ledova/ledova/issues/647)):
  append-only events, retained former members and staff-prepared outputs
  ([the register](business/register.md)).
- The secondary market ([#5](https://github.com/Ledova/ledova/issues/5),
  [#646](https://github.com/Ledova/ledova/issues/646)): order, matching and
  settlement under [accepted experimental limits](business/trading.md#accepted-experimental-limits),
  removed with payments on 8 December 2026 and now [planned](business/trading.md).
- Company-scoped on-chain approvals with expiry ([#648](https://github.com/Ledova/ledova/issues/648)),
  removed on 8 December 2026 and now
  [planned](business/wallets-and-chain.md#company-wallet-approvals).
- Shareholder publications ([#649](https://github.com/Ledova/ledova/issues/649)):
  documents, resolutions and dividends published by platform staff on the
  company's instruction, removed on 2 November 2026
  ([decision](decisions.md#shareholder-publications-removed)).
- Reporting and portability ([#650](https://github.com/Ledova/ledova/issues/650)):
  the [company pack](business/member-records.md#the-company-pack) and the
  [account-data export](engineering/records.md#account-data-export).
- [The signed-in app](https://github.com/Ledova/ledova/issues/732) rebuilt around
  the register on web and mobile ([decision](decisions.md#the-signed-in-app)),
  with shared API types generated from the committed OpenAPI snapshot
  ([decision](decisions.md#clients-and-api-types)).

## Remaining work

### Human release acceptance

The [11 October essential journey](operations/evidence/essential-register-2026-10-11.md)
records the joined web/company and iOS/member flow without routine platform-staff
actions. Genuine live human and physical-device release checks remain: the
website's operational acceptance under [#1586](https://github.com/Ledova/ledova/issues/1586),
then the iOS app's physical iPhone acceptance under
[#1590](https://github.com/Ledova/ledova/issues/1590). The controlled browser and
simulator observation does not establish them.

### Deferred

- Integrated AUD collection, partly paid allotments and calls, payment
  automation, reconciliation and refunds.
- Wallets and share classes on a chain, including tokenising an imported register
  ([planned](business/wallets-and-chain.md)), and splits and consolidations. A
  later tokenisation must preserve existing supply rather than issue those shares
  again.
- [Offerings and applications](business/offerings.md): not part of the first
  release; the design and decisions stay documented.

Deferred work is not cancelled or implicitly delivered; the existing authority,
privacy and retention safeguards stay effective. If the investor crypto on-ramp
returns, [#920](https://github.com/Ledova/ledova/issues/920)'s restriction and
guards return with it ([planned](business/wallets-and-chain.md#buying-crypto)).

## Not on the roadmap

The owner [closed the expansion tickets as not planned on 18 October](decisions.md#registry-focus-and-cancelled-expansion-tickets):
secondary share sales and AUD settlement expansion ([#869](https://github.com/Ledova/ledova/issues/869)),
advanced company resolutions and distributions ([#870](https://github.com/Ledova/ledova/issues/870)),
and filing preparation and submission integrations ([#872](https://github.com/Ledova/ledova/issues/872)).
These closures do not remove existing functionality or establish delivery of the proposals.

No off-ramp, public investor directory, retail offering or mainnet deployment
configuration is planned for the first releases. The
[legal positions](legal/positions.md) record the unresolved conditions before
any real-world use.
