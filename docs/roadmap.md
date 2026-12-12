# Roadmap

[Documentation](README.md) · [Current capabilities](product.md) · [Implementation index](plans/company-managed-registers/README.md)

The immediate goal is a free registry for Australian private companies under
Blueberry Money Pty Ltd. The [release decision](decisions.md#registry-only-public-release-under-blueberry-money)
keeps the preview limited to fictional data until the owner authorises the launch.
Use [open issues](https://github.com/Ledova/ledova/issues) for current tasks and claims.

## Remaining work

1. **Website** · [#1586](https://github.com/Ledova/ledova/issues/1586) tracks private
   operational checks, independent acceptance and the owner's launch decision.
   The [approved Terms version](decisions.md#launch-terms-draft) identifies the
   content to release. Its date does not establish when the service opens.
2. **iOS** · [#1590](https://github.com/Ledova/ledova/issues/1590) tracks physical
   iPhone acceptance, TestFlight distribution and App Review. Internal builds can
   support testing while website acceptance is pending. Public release follows it.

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
