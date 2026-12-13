# App Store listing

[Mobile releases](../../docs/engineering/mobile-releases.md#app-store-listing) · [Documentation](../../docs/README.md)

This is the proposed product page for the iOS app. Changes here reach App Store
Connect only when the owner directs a separate update. Keep reviewer access, contact
details, notes and App Store Connect identifiers private.

**Checked 13 December 2026.** Version 1.0.4 is in preparation for App Review.
The draft still selects build 92 and the five November screenshots. Build 107 is
available on internal TestFlight. The replacement screenshots below are ready for
review. [#1590](https://github.com/Ledova/ledova/issues/1590) tracks device checks,
the submission build and the release decision.

## Product page

| Field              | Value                                    |
| ------------------ | ---------------------------------------- |
| Name               | Ledova                                   |
| Subtitle           | Company ownership records                |
| Icon               | From the build: `mobile/assets/icon.png` |
| Primary category   | Finance                                  |
| Secondary category | Business                                 |
| Support URL        | https://ledova.io/contact                |
| Marketing URL      | https://ledova.io                        |
| Privacy policy URL | https://ledova.io/privacy-policy         |
| Copyright          | 2026 Blueberry Money Pty Ltd             |
| Age rating         | 4+                                       |
| Availability       | Australia only                           |

### Promotional text

See who owns what in your private company. Keep share classes, shareholders and employee awards in one clear ledger, and give people access to their own records.

### Description

```text
Ledova gives Australian private companies a clear picture of who owns what, and gives shareholders and employees their own view of their shares and awards.

FOR COMPANIES
• See ownership by share class on the Dashboard.
• Set up your ledger: share classes, class rights and shareholders.
• Record company-approved share issues, transfers and corrections.
• Record employee share awards and their vesting. An award is an entitlement, not issued shares.
• Invite shareholders and team members, and choose what each person can see and do.
• Prepare share certificates, inspection copies and the company pack.

FOR SHAREHOLDERS AND EMPLOYEES
• See your shares and awards in each company that invites you.
• Follow your vesting and download available certificates.
• Keep your details up to date in your profile.

CLEAR BOUNDARIES
Ledova keeps the ownership records a company supplies and shows them to the right people. The company remains responsible for its legal register, approvals and filings; Ledova does not review or approve them. Ledova does not collect investment money, arrange trades, hold assets or give legal, financial or tax advice.

PRIVATE BY DEFAULT
Each person sees only what their role allows. We don't sell personal information or use it for advertising. You can delete your account in Settings.

Ledova is provided by Blueberry Money Pty Ltd.
Terms: https://ledova.io/terms-of-service
Privacy: https://ledova.io/privacy-policy
Questions: hello@ledova.io
```

### Keywords

```text
share register,cap table,shareholders,equity,employee share scheme,ESS,vesting,share certificates
```

## Privacy labels

Each data type is linked to the user's account, used only to run the app and not used for tracking.

| Data type            | What it covers                                                             |
| -------------------- | -------------------------------------------------------------------------- |
| Name                 | The account holder's name and the names a company records                  |
| Email Address        | Sign-in, invitations and the addresses a company records                   |
| Phone Number         | The phone number in a company's details                                    |
| Physical Address     | The address a person keeps in Profile, and the addresses a company records |
| Other Financial Info | Shares, awards and the records behind them                                 |
| Other User Content   | Documents people upload                                                    |
| User ID              | The account                                                                |

Other Data Types, the birth date, came off on 20 November 2026, when build 92 replaced build 91. From that build
the app's sign-up asks only for the full name ([#1711](https://github.com/Ledova/ledova/issues/1711)).

## Screenshots

Captured on 13 December 2026 from `13a690dab` on the iPhone 17 simulator with the
fictional Purpose Demo company. Each JPEG is 1206 × 2622 pixels without transparency.

1. [Dashboard](screenshots/1-dashboard.jpg) shows personal and company ownership.
2. [Share class](screenshots/2-share-class.jpg) shows Ordinary shares and their recorded rights.
3. [Employee share scheme](screenshots/3-employee-scheme.jpg) lists awards across share classes.
4. [Award](screenshots/4-award.jpg) shows Morgan Reed Demo’s entitlement, issued shares and vesting history.
5. [Certificates](screenshots/5-certificates.jpg) shows certificate records for Ordinary shares.

<p>
  <img src="screenshots/1-dashboard.jpg" width="150" alt="Dashboard" />
  <img src="screenshots/2-share-class.jpg" width="150" alt="Share class" />
  <img src="screenshots/3-employee-scheme.jpg" width="150" alt="Employee share scheme" />
  <img src="screenshots/4-award.jpg" width="150" alt="Award" />
  <img src="screenshots/5-certificates.jpg" width="150" alt="Certificates" />
</p>

How to retake them is in [mobile releases](../../docs/engineering/mobile-releases.md#app-store-listing).
