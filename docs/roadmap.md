# Roadmap

[Documentation](README.md) · [Current capabilities](product.md) · [Implementation index](plans/company-managed-registers/README.md)

Blueberry Money Pty Ltd [opened the website to customers](decisions.md#registry-only-public-release-under-blueberry-money)
on 11 December 2026. The registry is free for Australian private companies.
The [Terms version](decisions.md#launch-terms-draft) is 2026-12-10.

## Remaining work

- [#1586](https://github.com/Ledova/ledova/issues/1586) tracks outstanding website
  acceptance checks and the overall release, including iOS.
- [#1590](https://github.com/Ledova/ledova/issues/1590) tracks the iOS app. Internal
  TestFlight builds are available. Physical iPhone acceptance, external testing,
  App Review and the owner's release decision remain outstanding.

Keep hosting procedures and operational evidence in private
[Ledova/infra](https://github.com/Ledova/infra). The [recorded walkthroughs](operations/README.md#evidence)
show what was tested at particular revisions.

## Deferred

Partly paid allotments and calls, [splits and consolidations](business/issuing-shares.md#splits-and-consolidations)
and integrated payment collection are outside the first release.

The [database-only decision](decisions.md#all-blockchain-code-removed) defines the registry
boundary. The earlier planned pages for [offerings](https://github.com/Ledova/ledova/blob/63a3da7cd91950ca151da9a861d779080d7aa2a9/docs/business/offerings.md),
[trading](https://github.com/Ledova/ledova/blob/63a3da7cd91950ca151da9a861d779080d7aa2a9/docs/business/trading.md) and [wallets](https://github.com/Ledova/ledova/blob/63a3da7cd91950ca151da9a861d779080d7aa2a9/docs/business/wallets-and-chain.md) remain in
Git history. Reconsidering any of them requires a new scope decision.

## Not on the roadmap

The owner [closed the expansion proposals](decisions.md#registry-focus-and-cancelled-expansion-tickets)
for secondary sales and AUD settlement, advanced governance and distributions,
and filing integrations. Any new proposal needs its own scope decision.
