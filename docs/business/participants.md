# Investors and members

[Business processes](README.md) · [Documentation](../README.md)

How people take part in Ledova: accounts and the self-reported profile. It is written for
investors, support staff and engineers learning the domain. Members' access to their own register
records is in [member records](member-records.md).

- [Accounts](#accounts)
- [Profile and Settings](#profile-and-settings)

Ledova does not verify anyone's identity
([decision](../decisions.md#identity-verification-removed)), and there are no investor
classification claims, payslips or company eligibility decisions
([decision](../decisions.md#verification-limited-to-id-checks)). Wallets, company wallet approvals
and transaction monitoring left the code on 8 December 2026 ([planned](wallets-and-chain.md)).

## Accounts

### Investor signup

1. Create your account, verify your email with the emailed code and your current password,
   and choose **Individual investor** as the account type.
   Company representatives follow [company signup](companies.md#company-signup).
2. Complete your personal profile, review it and choose **Complete signup**, which accepts the
   Terms of Service and Privacy Policy. Signup asks no eligibility questions and collects no
   financial-profile answers, on the web or in the app.

An unfinished account with verified email can sign in again and resume. Before verification,
enter the same email and password on signup to request a new code. Existing passwords remain
usable for sign-in and resuming signup; new and replacement passwords must pass the configured
length, common-password, numeric-only and account-similarity checks.

### Going back and changing your email

Once your email is verified, **Go back** never returns to the code screen. From Choose account
type it opens **Your account**, which shows your verified email; **Continue** keeps everything you
have saved.

To use a different email, enter the new address twice there with your current password. This starts
signup again on the same account: Ledova sends a code to the new address, signs you out everywhere
and clears your account type and your personal and financial details. A company you
have already saved stays with your account. Once you have chosen **Complete company setup**, or signup is complete,
the email can no longer be changed this way.

### Recovering your password

Below Sign in or email verification, choose **Reset it** after "Forgot your password?". On the web,
enter your email on the recovery page; in the app, enter it on Sign in before choosing Reset it. The
acknowledgement is the same whether or not an eligible account exists. An active account with a
usable password receives a reset link, including an account whose signup or email verification
is unfinished. The link is valid for ten minutes and one use. Open it on the web, enter and confirm
a new password, then sign in on the
web or return to the app. This also recovers an address registered with a password you do not know.

A successful reset verifies that email, clears old verification codes and signs out every existing
session. Saved signup progress and companies remain on the same account. Recovery does not
reactivate an account, complete signup, change account standing or change company access.

Delivery requires the installation's email sender and worker. The current hosted preview's
delivery limitations remain separate from this software flow; provider acceptance alone does not
establish inbox delivery. The app requests the recovery email; the emailed link opens the web
password replacement page.

### Account standing

An account is Pending, Active, Rejected, Suspended or Terminated. It starts Pending and changes only
when staff change its standing.

## Profile and Settings

### Member profile

Signup, on the web and in the app, collects a full name after email verification. It does not
request a birth date, phone or address.

Profile shows Personal information: full name, email and address. Personal-details editing opens
inline, with aligned Cancel and save actions. Account-only phone, birth date, citizenship and
residence country details have been removed, including their stored values
([decision](../decisions.md#account-only-profile-details-removed)).

To change your full name or address, choose **Edit**, change
them and choose **Save**. These details are self-reported. A Profile save creates no company
appointment or member association. While your account is linked to a member of
a company's register, saving your full name or residential address also updates that register, with
a dated record in its history; an empty field keeps what the register holds. An address can be
postal; Ledova does not require every company administrator to provide a residential address
([particulars from Profile](member-records.md#particulars-from-profile);
[member access](member-records.md#member-access)).

### Settings

On web, Dashboard selects the company used across company-related pages, without repeated company
pickers or a workspace or role selector. Company appointments and actual member links determine the
available records and actions; choosing a company grants neither.

Settings opens Profile, with **Account** and **Data and privacy** beside it for everyone. Team
appears where company access permits. It remains reachable for accepting
a company invitation: **Settings → Account → Invitations → Company officer invitation** provides
**Accept**, opening Team's guarded accept form. Member access stays
under company [Shareholders](register.md#the-register-page), on the web and in the app.

**Profile** combines Personal information with permitted Company details. Each editor retains its own
permissions; personal changes do not edit company information, but linked member particulars follow
the Profile change described above.

**Account** shows **Security** (the password with **Change**), **Account details** (**Member
since**, such as "21 Oct 2026", and **Last login**, such as "2 Nov 2026, 1:38 pm"), **Terms of
Service**, **Invitations** and **Your appointments**.
Terms shows the accepted version’s timestamp or an explicit **Accept** action beside the
versioned text; earlier booleans are not treated as acceptance. Invitations has a
**Shareholder invitation** row whose **Accept** opens Member invitation, and a **Company officer
invitation** row whose **Accept** opens Team's accept form (owner, 3 and 5 November 2026). Your
appointments lists your company appointments, with **Show the declaration** where one was recorded
and **Revoke** until it is revoked, and, for a company's owner, **Representative authority**
([appointments](companies.md#team-invitations-and-appointments)). The theme is the **Dark theme**
switch beside Sign out (remembered in this browser with Paper as the default).

**Data and privacy** holds the less frequent actions, in the same rows as Account: each names the
action and what it does on the left, with **Export** or **Delete** on the right.

- **Export data** downloads an account summary as JSON, separate from company-held records
  ([account-data export](../engineering/records.md#account-data-export)).
- **Delete account** ends sign-in and erases personal profile and financial answers, preferences,
  device tokens and inbox notifications. Company particulars, documents and history remain
  separate.
  The confirmation explains this scope and requires the current password on web and mobile. A
  refused password leaves the account signed in; successful closure clears account data. See
  [account erasure](../engineering/security.md#account-closure-and-export) for exact clocks.
  Deleting a company is separate ([Deleting a company](companies.md#deleting-a-company)).

On mobile, Settings has the same three pages for the selected company, then
[Team](companies.md#team-invitations-and-appointments) where that company can be managed. Its current Account has **Security**, **Account details**,
**Invitations** and **Your appointments**; the new web Terms renewal card is not yet a native screen.
Security has **Change** for the password and the biometric sign-in (such as
**Face ID sign-in**) and **App lock** switches, App lock asking for biometrics when you come back to
the app. Invitations' **Shareholder invitation** row opens the app's member
[invitation](member-records.md#accepting-an-invitation), and its **Company officer invitation** row
opens Team's accept form, as on the web. On
Data and privacy, **Export** saves or shares a private JSON file. **Sign out** and the **Dark
theme** switch, saved on the device, are in the menu.

Next: [company setup](companies.md) ·
[issuing shares](issuing-shares.md) ·
[member records](member-records.md) · [planned trading](trading.md)
