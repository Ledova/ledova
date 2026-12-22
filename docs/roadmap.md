# Roadmap

[Documentation](README.md) · [Current capabilities](product.md) · [Implementation index](plans/company-managed-registers/README.md)

Blueberry Money Pty Ltd [opened the website to customers](decisions.md#registry-only-public-release-under-blueberry-money)
on 11 December 2026. It is free, and serves only people connected with Blueberry Money.
The [Terms version](decisions.md#terms-and-software-rights) is 2026-12-22.

## Remaining work

- [#1586](https://github.com/Ledova/ledova/issues/1586) tracks outstanding website
  acceptance checks and the overall release, including iOS.
- [#1590](https://github.com/Ledova/ledova/issues/1590) tracks the iOS app.
  [Version 1.0.4 (127) was submitted to App Review](https://github.com/Ledova/ledova/issues/1590#issuecomment-7934478630)
  on 22 December 2026. The owner reported installing that build through
  [internal TestFlight](decisions.md#ios-testing-and-distribution) and completing the
  [physical iPhone checklist](engineering/mobile-releases.md#pre-release-device-checks).
  The App Review outcome, confirmation of unlisted distribution and the owner's
  release decision remain open.

The [release decision](decisions.md#ledovaio-rebuild-and-release-authorisation)
sets the hosting and operational-evidence policy. The [recorded walkthroughs](operations/README.md#evidence)
show what was tested at particular revisions.

## Deferred

Partly paid allotments and calls, [splits and consolidations](business/issuing-shares.md#splits-and-consolidations)
and integrated payment collection are outside the first release.

The [registry is database-only](decisions.md#all-blockchain-code-removed).
Secondary sales and AUD settlement, trading, wallets, advanced governance,
distributions and filing integrations require a new scope decision.
