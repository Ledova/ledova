# Ledova

Ledova helps Australian private companies and their shareholders understand
who owns what and how ownership changes. Companies can bring in existing
holdings, record issues and transfers, track employee awards and invite members
to see their own records. An award counts towards ownership only when shares
are issued.

The company makes the decisions and maintains its legal register and filings.
Ledova keeps a [mirror of the company's records](docs/product.md).

> **Experimental and unaudited.** Use fictional data only. This preview is
> unsuitable for real companies, securities, funds or personal information.
> Ledova makes no claim of regulatory compliance or legal recognition.

The [roadmap](docs/roadmap.md) covers website and iOS acceptance for a free
registry service under Blueberry Money Pty Ltd. See the [decisions](docs/decisions.md)
for the scope and the [regulatory pathway](docs/regulatory-pathway.md) for
conditions on operation with real participants.

## Main components

| Component | Responsibility |
| --- | --- |
| `backend/` | Django API and admin, PostgreSQL data and background jobs |
| `dashboard/` | React web interface for companies and members |
| `mobile/` | Expo / React Native client |
| `packages/` | Shared client types, services, hooks and design tokens |
| `site/` | Public landing page and website |

The [engineering overview](docs/engineering/README.md) shows how these pieces
work together and links to each area's guide. The
[business processes](docs/business/README.md) explain how companies, members and
platform staff use them.

## Get started

Follow [local setup and first use](docs/getting-started.md) for prerequisites,
starting the stack, signing in and preparing a synthetic demo. The
[documentation index](docs/README.md) routes to the product, operations,
contributing and legal material. Report vulnerabilities through the
[security policy](SECURITY.md).

## Ownership and license

Ronildo da Rocha Braga Junior created and maintains Ledova. Contributors retain
copyright in their contributions. Blueberry Money sponsors the work and intends
to be its first hosted platform operator; sponsorship transfers neither
ownership nor control over the project.

Ledova is public and source-available under the
[Ledova Noncommercial License 1.0](LICENSE). You may download, study, modify and
share it for the permitted noncommercial purposes, including preparing
contributions. Commercial use, including internal business use and paid services,
and using its code to offer a competing product or service, even for free,
require a separate written license. There is no automatic open-source conversion
under this license, and it grants no general trademark rights.

Developers are welcome to fork the repository and contribute fixes, tests,
documentation and improvements. Read the [contribution terms](CONTRIBUTING.md#licensing-of-contributions)
before submitting work. Contact Ronildo da Rocha Braga Junior through the
[repository](https://github.com/Ledova/ledova) to discuss commercial permission.

Earlier grants remain effective: releases before 2026-09-10 remain under Apache
2.0, and versions published under FSL retain their two-year future Apache grant.
The new terms do not revoke those rights or replace third-party licenses. See
the [licensing position](docs/legal/positions.md#5-software-licensing-and-commercial-permission)
for the transition and operating-company arrangements.
