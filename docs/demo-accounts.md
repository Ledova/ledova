# Local demo accounts

[Documentation](README.md) · [Local setup](getting-started.md)

These intentionally published fictional credentials are for the local walkthrough. The owner
authorised local use on 28 October 2026 (Jordan Ellis's on 29 October 2026). This guide covers
localhost only; hosted operation and launch acceptance are tracked separately under
[#1586](https://github.com/Ledova/ledova/issues/1586). Real passwords, tokens, cookies and runtime
environment files stay outside Git.

Last credential verification: **30 October 2026** (Australia/Sydney). All five accounts signed in
to the local API with these addresses and passwords. This is not a current hosted-access check.

## Where they work

This Mac has a dedicated walkthrough database. On a fresh checkout follow
[local setup](getting-started.md) instead. The default Compose setup serves the
dashboard on port 5174 and the public site on 5173.

| Where     | Sign in at                                     | Data                                                    |
| --------- | ---------------------------------------------- | ------------------------------------------------------- |
| This Mac  | **http://localhost:5173/signin**               | `ledova_walkthrough_20261021` in the local PostgreSQL   |

The local walkthrough has five demo accounts and no platform staff account. It captures messages
such as invitations in its private mailbox rather than sending them externally. Local fixtures
are separate from any hosted records. The [Privacy policy](https://ledova.io/privacy-policy)
describes the hosted service's current email handling.

## Sign in

Sign out before switching accounts. Reuse the existing `ledova_walkthrough_20261021`
database. Resetting it or recreating accounts can invalidate the credentials and
fixtures. The [fixture history](#other-walkthrough-records) covers the earlier
database and the October rebuild.

| Person              | Test role                             | Email                      | Password                                      | What to test                                                                     |
| ------------------- | ------------------------------------- | -------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------- |
| Alex Demo           | Company administrator and shareholder | `director@ledova.io`       | `5TASnw2RJQcPhZ-u-gXvbmF6nk0cRLVM`            | Company Dashboard, Ledger, Shareholders, Employee scheme, Documents and Settings |
| Taylor Demo         | Shareholder                           | `shareholder1@ledova.io`   | `3anR1YOjxLrNKqm8U2QtP3j_IsU7jafd`            | My shares and member documents                                                   |
| Casey Demo          | Employee shareholder                  | `employee1@ledova.io`      | `Q9NyOM_HQM_E2QxwgpvA9wzs2wXTQ9Mv`            | My shares, employee award records and certificates                               |
| Quinn Investor Demo | Investor                              | `investor1@ledova.io`      | `TwAFv-SU0E-nrW5je-idauWmZPly8-ZUcMXCTRJMVus` | My shares and investor certificate records                                       |
| Jordan Ellis        | Second Purpose Demo officer           | `director@blueberry.money` | `sQS6zJDzdXdXO0SsAPCdksvL-kwhP42i`            | Purpose Demo Team and company authority                                          |

The addresses name each account's role, at the owner's domains ledova.io and blueberry.money.
Until 30 October 2026 they ended in @purpose-demo.test. They were then renamed in place on the local
walkthrough ([#1439](https://github.com/Ledova/ledova/issues/1439)), so each account kept its records
and password. Records the app never changes still hold the old addresses:

- a company's member access page lists each invitation's address and the address each member
  accepted with;
- authority requests keep the requester's details as recorded when made;
- the sample evidence files carry the address they were made with.

## What the account types mean

One sign-in can have different relationships with each company. An administrator appointment
permits company tasks within its capabilities; an accepted member invitation permits that person's
own records. Being a shareholder, investor or employee does not grant company administration.
An employee award is an entitlement; only an actual issue adds shares to holdings.

```mermaid
flowchart LR
    Login["One sign-in account"] --> Appointment["Company appointment"]
    Login --> Association["Accepted member invitation"]
    Appointment -->|Assigned capabilities| Admin["Company Dashboard, Ledger, Shareholders, Employee scheme and outputs"]
    Association --> Member["Own shares, awards and certificates"]
```

- **Alex Demo:** company administrator for three companies, and a member of Purpose Demo.
  This is the mixed-role example: one account, with independent company and personal access. At
  Purpose Demo his appointment also holds prepare and approve; at Banksia and Harbour he is an
  administrator only.
- **Taylor Demo:** shareholder/member in three companies; no company administration.
- **Casey Demo:** employee shareholder/member in Purpose Demo only, with an award and issued shares.
- **Quinn Investor Demo:** investor and member in Purpose Demo, with access to personal
  holdings and no company administration.
- Taylor, Casey and Quinn are active investors.
- **Jordan Ellis:** a second Purpose Demo officer, added on 29 October 2026 to re-appoint Alex with
  prepare and approve.

Other people in the ledger are records, not automatic sign-ins. Access to company-wide ownership
also depends on company sharing and current permissions.

```mermaid
flowchart LR
    Alex["Alex: administrator and member"] -->|Administrator and member| Purpose["Purpose Demo Pty Ltd"]
    Alex -->|Administrator| Harbour["Harbour Grove Labs Demo Pty Ltd"]
    Alex -->|Administrator| Banksia["Banksia Energy Demo Pty Ltd"]
    Taylor["Taylor: shareholder"] -->|Member| Purpose
    Taylor -->|Member| Harbour
    Taylor -->|Member| Banksia
    Casey["Casey: employee shareholder"] -->|Member and employee award| Purpose
    Quinn["Quinn: investor"] -->|Member| Purpose
    Jordan["Jordan: officer"] -->|Administrator| Purpose
```

### Fixture snapshot

Recorded 27 October 2026; use the running application for current balances and company status.

| Account     | Company                         | Issued shares held      |
| ----------- | ------------------------------- | ----------------------- |
| Alex Demo   | Purpose Demo Pty Ltd            | 7,900 ORD               |
| Taylor Demo | Purpose Demo Pty Ltd            | 100 ORD                 |
| Taylor Demo | Harbour Grove Labs Demo Pty Ltd | 1,500 ORD and 250 PRA   |
| Taylor Demo | Banksia Energy Demo Pty Ltd     | 5,000 ORD and 1,000 PRF |
| Casey Demo  | Purpose Demo Pty Ltd            | 250 ORD                 |

Alex's Purpose member access was linked through invitation and acceptance for #1360; matching a
display name alone grants no access. Taylor has three associations and Casey has one. Company
aggregate sharing is enabled in the demo data.

### Other walkthrough records

The October walkthrough also included inspection copies and company packs,
a fund and a family trust at Banksia, and employee awards and issues at
Banksia and Harbour. Check the running application for current records.

The [fixture history and 7 November handover](https://github.com/Ledova/ledova/blob/e1588882447a367d2df22a100db3f2863aa1f24e/docs/demo-accounts.md#L110-L228)
preserve the original setup, recovery notes and checks for that revision.
For current work use [open issues](https://github.com/Ledova/ledova/issues)
and the [testing guide](engineering/testing.md).

## Continue on this Mac

Read [AGENTS.md](../AGENTS.md) before starting work. Reuse running servers and the database. Do not start another instance on an occupied
port. The walkthrough servers are stopped between sessions; PostgreSQL, Redis and ClamAV run in Docker
(`docker start ledova-postgres-1 ledova-redis-1 ledova-clamav-local` after a restart).

The dashboard normally runs at **http://localhost:5173** and the API at **http://localhost:8000**.
When no account can sign in, check that the API answers: **http://localhost:8000/health/** should
return `OK`. PostgreSQL must be running. If the API or dashboard has stopped, start them in separate
terminals:

```sh
cd /Users/ronildo/Developer/ledova
/Users/ronildo/.local/state/ledova/web-walkthrough-20261021/.venv/bin/python /Users/ronildo/.local/state/ledova/web-walkthrough-20261021/walkthrough-server.py
```

```sh
cd /Users/ronildo/Developer/ledova
PATH=/Users/ronildo/.nvm/versions/node/v22.22.2/bin:$PATH VITE_API_URL=http://localhost:8000 npm run dev -w dashboard -- --host 127.0.0.1 --port 5173 --strictPort
```

For the app, start Metro the same way and open the dev client on the simulator:

```sh
cd /Users/ronildo/Developer/ledova/mobile
PATH=/Users/ronildo/.nvm/versions/node/v22.22.2/bin:$PATH EXPO_PUBLIC_API_URL=http://localhost:8000 EXPO_PUBLIC_MARKETING_URL=http://localhost:5176 npx expo start --dev-client --localhost --port 8081
```

The backend launcher uses its private local environment and invitation mailbox rather than external
email. Keep those runtime files, cookie jars and invitation links out of Git and public artifacts.
Keep `~/Developer/ledova-artifacts/` outside the repository and preserve unrelated evidence.
Update this guide when a local demo password or scenario changes. Keep hosted acceptance separate
under [#1586](https://github.com/Ledova/ledova/issues/1586).
