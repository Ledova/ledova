# App Store listing

[Mobile releases](../../docs/engineering/mobile-releases.md#app-store-listing) · [Documentation](../../docs/README.md)

This is the proposed product page for the iOS app. Changes here reach App Store
Connect only when the owner directs a separate update. Keep reviewer access, contact
details, notes and App Store Connect identifiers private.

**Text updated 22 December 2026** for the owner's decision that ledova.io is for people connected
with Blueberry Money. The app goes to App Review for
[unlisted distribution](https://developer.apple.com/support/unlisted-app-distribution/): people
install it from a direct link and it does not appear in App Store search.
[#1590](https://github.com/Ledova/ledova/issues/1590) tracks the submission build, device checks and
release.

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
| Availability       | Australia only, unlisted on approval     |
| Release            | Manual, after approval                   |

### Promotional text

See your Blueberry Money shares and employee awards in one place, and follow your vesting.

### Description

```text
Ledova is where Blueberry Money Pty Ltd shows its employees and investors their own shares and awards, and keeps its ownership records.

FOR SHAREHOLDERS AND EMPLOYEES
• See your shares and awards.
• Follow your vesting. An award is an entitlement, not issued shares.
• View your certificate history.
• Keep your details up to date in your profile.

FOR PEOPLE WHO MANAGE THE RECORDS
• See ownership by share class on the Dashboard.
• Record company-approved share issues, transfers and corrections.
• Record employee share awards and their vesting.
• Invite shareholders and team members, and choose what each person can see and do.
• Prepare share certificates, inspection copies and the company pack.

WHO IT IS FOR
Ledova is for people connected with Blueberry Money. Anyone can open an account, but you see share records only after Blueberry Money gives you access to them. It is not a service for other companies.

WHAT IT IS NOT
Ledova copies share details from the company's records. It is not the company's register of members or ASIC's record. It does not collect investment money, arrange trades, hold assets or give legal, financial or tax advice.

YOUR PRIVACY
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
