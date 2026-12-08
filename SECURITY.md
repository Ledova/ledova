# Security Policy

How to report a vulnerability in Ledova, and what is in scope.

## Dependency advisories

CI fails on a new production advisory. The
[dependency-advisory gate](docs/engineering/gates.md#dependency-advisories) says
which commands run the npm and `pip-audit` checks and when; Dependabot's
configuration remains separate from them.

The gate accepts only the fixed package and advisory pairs below. A different
package, a new advisory ID, a critical npm finding, an audit tool failure or
missing or malformed output fails the check. It does not add exceptions from
the current audit result.

The npm exceptions apply to `mobile/` only; the root, `site/` and
`contracts/` audits must stay completely clean. The original entries preserve the
findings accepted on 5 October 2026, less `elliptic`, which left with the mobile
wallet libraries, and `node-forge`, which 1.4.2 fixes. All belong to the Expo and
Metro developer toolchain, whose SDK upgrade remains separate work. The earlier toolchain risk acceptance does
not authorise additional advisories in that category.

| Package           | Accepted advisory ID  |
| ----------------- | --------------------- |
| `brace-expansion` | `GHSA-6j4f-fj2g-mc7p` |
| `brace-expansion` | `GHSA-q2hr-2g5m-vwhr` |
| `brace-expansion` | `GHSA-qhr7-859c-m2p7` |
| `glob`            | `GHSA-c6wh-w8c3-cv3g` |
| `image-size`      | `GHSA-5p2g-fcmc-qvqq` |
| `image-size`      | `GHSA-w3rx-r6r6-pgpr` |
| `minimatch`       | `GHSA-c859-jr93-m5j4` |
| `minimatch`       | `GHSA-g3hv-75wg-m249` |
| `postcss`         | `GHSA-6g55-p6wh-862q` |
| `postcss`         | `GHSA-fxqj-rqcc-2cmp` |
| `postcss`         | `GHSA-qx2v-qp2m-jg93` |
| `postcss`         | `GHSA-r28c-9q8g-f849` |
| `tar`             | `GHSA-25mm-r35j-6hgm` |
| `tar`             | `GHSA-343g-5v7x-x325` |
| `tar`             | `GHSA-3wwj-8j6r-q339` |
| `tar`             | `GHSA-4pf9-5fpx-xmr6` |
| `tar`             | `GHSA-5qxq-cgm8-6j7r` |
| `tar`             | `GHSA-6wwr-g865-f46r` |
| `tar`             | `GHSA-72fp-85cc-g945` |
| `tar`             | `GHSA-7c32-79xj-j3jp` |
| `tar`             | `GHSA-9239-v992-p74f` |
| `tar`             | `GHSA-98v3-7xjr-fg83` |
| `tar`             | `GHSA-9hmx-4f52-v64x` |
| `tar`             | `GHSA-ffhw-4r4q-5cwv` |
| `tar`             | `GHSA-gvrf-jx37-rjv5` |
| `tar`             | `GHSA-hqgx-p3r3-2cfg` |
| `tar`             | `GHSA-jmj2-9c5q-vw73` |
| `tar`             | `GHSA-mhqm-9wj8-w7r4` |
| `tar`             | `GHSA-mpg7-vg3p-wc3m` |
| `tar`             | `GHSA-p96f-8xj2-g85p` |
| `tar`             | `GHSA-qv2w-fc3h-pm27` |
| `tar`             | `GHSA-rgjp-p5j7-w36x` |
| `tar`             | `GHSA-wpwg-r92p-fjjh` |
| `tar`             | `GHSA-xm6h-2993-3ch9` |
| `uuid`            | `GHSA-w5hq-g745-h8pq` |

The owner accepted the mobile-only `tar` advisories, `glob` / `GHSA-c6wh-w8c3-cv3g`
and `minimatch` / `GHSA-c859-jr93-m5j4` on 8 December 2026, until the Expo SDK
upgrade. Each is fixed only in a major version that the toolchain does not yet
allow:

- `tar` 7.5.24. Expo's CLI requires `^7.5.2` and uses it to unpack the project
  template during `expo prebuild`. A crafted template archive could write outside
  the extraction directory or exhaust memory. All 22 advisories are fixed only in
  8.x.
- `glob` 7.2.3. React Native 0.81, its codegen, `rimraf` and `test-exclude`
  require `^7`. An absolute `ignore` pattern can be bypassed when the root path
  contains braces.
- `minimatch` 9.0.9. Expo's CLI, `@expo/fingerprint` and `@expo/metro-config`
  require `^9`, and the fix is in 11.0.8. `minimatch.escape()` output can match
  more or less than its input.

Reconsider these exceptions with the Expo SDK upgrade, and before a
store-distributed build. They do not apply to the root, `site/` or `contracts/`
audits or to another advisory.

The owner separately accepted the mobile-only `minimatch` / `GHSA-g3hv-75wg-m249`
pair on 31 October 2026. The vulnerable `minimatch` 3.1.5 comes with mobile's
development tooling: directly from ESLint and its React plugin, and through
`glob` 7 from React Native 0.81 and its codegen, Jest and its coverage
instrumentation, and a Chromium launcher's cleanup. These match patterns from
project files only.
`minimatch` 3 exports a different module API from the patched 11.0.1, so no
override can apply it, and the 9.x copies come from Expo's own packages, which
still require `^9`. Reconsider this exception with the React Native and Expo
SDK upgrade, and before a store-distributed build. It does not apply to the web,
backend or another advisory.

The backend exception is the exact pair `pytest` / `PYSEC-2026-1845`.
`bitcoin-message-tool` declares `pytest` as a runtime dependency, but the
application never imports it and the advisory needs it to be running. This
preserves the existing accepted exception without adding an unimported package
to production requirements.

Every accepted exception must be revisited before any mainnet or
store-distributed build.

## Reporting a vulnerability

Report vulnerabilities privately through
[GitHub's private vulnerability reporting](https://github.com/Ledova/ledova/security/advisories/new)
for this repository. Do **not** open a public issue for a security problem.

You should receive an acknowledgement within a few days. This is a spare-time
source-available project, so please allow a reasonable window for a fix before any
public disclosure.

## Scope and expectations

Ledova is an experimental, unaudited reference implementation intended for local
and public-testnet use only. It is not operated as a hosted service, and it
makes no production-security or compliance claims.

Known open security work is tracked publicly in the issues labeled
[`hardening`](https://github.com/Ledova/ledova/issues?q=is%3Aopen+label%3Ahardening).
Reports that duplicate an item already listed there are still welcome, but will
likely be folded into the existing issue rather than fixed immediately.

## Out of scope

- Vulnerabilities in third-party dependencies without a demonstrated impact on
  this codebase. Please report those upstream.
- Findings that only apply when the software is deployed contrary to its
  documented testnet-only, non-production intent.
