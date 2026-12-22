# Security Policy

How to report a vulnerability in Ledova, and what is in scope.

## Dependency advisories

The [CI gate](docs/engineering/gates.md#dependency-advisories) rejects new
production advisories and checks development dependencies at the JavaScript
root and in `site/` just as strictly. CI reports additional mobile development
findings separately for review. Critical npm findings in any scan, audit tool
failures and incomplete or inconsistent reports always block CI.

There is one accepted dependency advisory. Any other exception requires
explicit owner acceptance of the exact package, advisory and scope, with a
reason and a condition for removal recorded here. The Expo SDK 58 upgrade
retired all mobile exceptions.

- **Pillow, CVE-2026-137940 (GHSA-rr9w-vmjp-9cg9), backend only.** Accepted by
  the owner on 22 December 2026
  ([#2970](https://github.com/Ledova/ledova/issues/2970)). A crafted 32-bit
  integer image can crash a program that divides it with `ImageMath`. No fixed
  release exists. The backend does not use `ImageMath`, and opens only PNG and
  JPEG uploads, in a separate limited process. Remove this exception when a
  fixed Pillow is released and required in `backend/requirements.txt`.

## Reporting a vulnerability

Report vulnerabilities privately through
[GitHub's private vulnerability reporting](https://github.com/Ledova/ledova/security/advisories/new)
for this repository. Do **not** open a public issue for a security problem.

You should receive an acknowledgement within a few days. This is a spare-time
source-available project, so please allow a reasonable window for a fix before any
public disclosure.

## Scope and expectations

Ledova is an experimental, unaudited reference implementation intended for
non-production use only. It is not operated as a hosted service, and it makes no
production-security or compliance claims.

Known open security work is tracked publicly in the issues labeled
[`hardening`](https://github.com/Ledova/ledova/issues?q=is%3Aopen+label%3Ahardening).
Reports that duplicate an item already listed there are still welcome, but will
likely be folded into the existing issue rather than fixed immediately.

## Out of scope

- Vulnerabilities in third-party dependencies without a demonstrated impact on
  this codebase. Please report those upstream.
- Findings that only apply when the software is deployed contrary to its
  documented non-production intent.
