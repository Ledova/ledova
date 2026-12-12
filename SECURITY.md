# Security Policy

How to report a vulnerability in Ledova, and what is in scope.

## Dependency advisories

The [CI gate](docs/engineering/gates.md#dependency-advisories) rejects new
production advisories and checks development dependencies at the JavaScript
root and in `site/` just as strictly. CI reports additional mobile development
findings separately for review. Critical npm findings in any scan, audit tool
failures and incomplete or inconsistent reports always block CI.

Only the exact pairs below are accepted in the mobile production audit.
Since the original acceptance on 5 October 2026, removing the mobile wallet
libraries removed `elliptic`, version 1.4.2 fixed `node-forge`, and in-range
updates fixed `brace-expansion` on 8 December. Updating `@expo/config-plugins`
to 54.0.6 removed the affected `uuid` dependency from `xcode`.

| Package      | Accepted advisory ID  |
| ------------ | --------------------- |
| `glob`       | `GHSA-c6wh-w8c3-cv3g` |
| `image-size` | `GHSA-5p2g-fcmc-qvqq` |
| `image-size` | `GHSA-w3rx-r6r6-pgpr` |
| `minimatch`  | `GHSA-c859-jr93-m5j4` |
| `minimatch`  | `GHSA-g3hv-75wg-m249` |
| `postcss`    | `GHSA-6g55-p6wh-862q` |
| `postcss`    | `GHSA-fxqj-rqcc-2cmp` |
| `postcss`    | `GHSA-qx2v-qp2m-jg93` |
| `postcss`    | `GHSA-r28c-9q8g-f849` |
| `tar`        | `GHSA-25mm-r35j-6hgm` |
| `tar`        | `GHSA-343g-5v7x-x325` |
| `tar`        | `GHSA-3wwj-8j6r-q339` |
| `tar`        | `GHSA-4pf9-5fpx-xmr6` |
| `tar`        | `GHSA-5qxq-cgm8-6j7r` |
| `tar`        | `GHSA-6wwr-g865-f46r` |
| `tar`        | `GHSA-72fp-85cc-g945` |
| `tar`        | `GHSA-7c32-79xj-j3jp` |
| `tar`        | `GHSA-9239-v992-p74f` |
| `tar`        | `GHSA-98v3-7xjr-fg83` |
| `tar`        | `GHSA-9hmx-4f52-v64x` |
| `tar`        | `GHSA-ffhw-4r4q-5cwv` |
| `tar`        | `GHSA-gvrf-jx37-rjv5` |
| `tar`        | `GHSA-hqgx-p3r3-2cfg` |
| `tar`        | `GHSA-jmj2-9c5q-vw73` |
| `tar`        | `GHSA-mhqm-9wj8-w7r4` |
| `tar`        | `GHSA-mpg7-vg3p-wc3m` |
| `tar`        | `GHSA-p96f-8xj2-g85p` |
| `tar`        | `GHSA-qv2w-fc3h-pm27` |
| `tar`        | `GHSA-rgjp-p5j7-w36x` |
| `tar`        | `GHSA-wpwg-r92p-fjjh` |
| `tar`        | `GHSA-xm6h-2993-3ch9` |

The owner accepted the mobile-only `tar` advisories, `glob` / `GHSA-c6wh-w8c3-cv3g`
and `minimatch` / `GHSA-c859-jr93-m5j4` on 8 December 2026, until the Expo SDK
upgrade. Each is fixed only in a major version that the toolchain does not yet
allow:

- `tar` 7.5.24. Expo's CLI requires `^7.5.2` and uses it to unpack the project
  template during `expo prebuild`, and the Expo Go download on Windows or when the
  system `tar` fails. A crafted archive could write outside the extraction
  directory or exhaust memory. All 22 advisories are fixed only in
  8.x.
- `glob` 7.2.3. React Native 0.81, its codegen, `rimraf` and `test-exclude`
  require `^7`. An absolute `ignore` pattern can be bypassed when the root path
  contains braces.
- `minimatch` 9.0.9. Expo's CLI, `@expo/fingerprint` and `@expo/metro-config`
  require `^9`, and the fix is in 11.0.8. `minimatch.escape()` output can match
  more or less than its input.

The owner separately accepted the mobile-only `minimatch` / `GHSA-g3hv-75wg-m249`
pair on 31 October 2026. The [affected range](https://github.com/advisories/GHSA-g3hv-75wg-m249)
includes the 9.x and 10.x copies in the mobile lockfile. Expo packages still
require 9.x. The 3.x copy is outside this advisory's range.

Revisit all accepted exceptions with the Expo SDK upgrade and before any
mainnet or store-distributed build.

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
