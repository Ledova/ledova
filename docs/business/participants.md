# Investors and members

[Business processes](README.md) · [Documentation](../README.md)

This guide covers [accounts](#accounts) and [personal settings](#profile-and-settings).
See [member records](member-records.md) for access to a company's register.
Ledova relies on [self-reported details](../decisions.md#accounts-and-sessions).
It does not verify identity, collect payslips or decide investor eligibility.

## Accounts

### Investor signup

1. Create your account and enter the code sent to your email. Re-enter your password if prompted,
   for example after reloading the page. Choose **Shareholder or employee** as the account type.
   Company representatives follow [company signup](companies.md#company-signup).
2. Complete your personal profile, review it and choose **Complete signup**, which accepts the
   Terms of Service and Privacy Policy. Signup asks no eligibility or financial questions, on the
   web or in the app.

An unfinished account with verified email can sign in again and resume. Before verification,
enter the same email and password on signup to request a new code. Existing passwords remain
usable for sign-in and resuming signup; new and replacement passwords must pass the configured
length, common-password, numeric-only and account-similarity checks.

Where the operator [approves company accounts](../operations/configuration.md#approving-company-accounts),
**Company representative** stays unavailable, with a short explanation, until your account is
approved. You can wait on that screen or sign in again later.

### Going back and changing your email

Once your email is verified, **Go back** never returns to the code screen. From Choose account
type it opens **Your account**, which shows your verified email; **Continue** keeps everything you
have saved.

To use a different email, enter the new address twice there with your current password. This starts
signup again on the same account: Ledova sends a code to the new address, signs you out everywhere
and clears your account type and your personal details. A company you
have already saved stays with your account. Once you have chosen **Complete company setup**, or signup is complete,
the email can no longer be changed this way.

### Recovering your password

On Sign in or email verification, look below the divider. On the web, choose **Reset password**
and enter your email on the recovery page. The app uses the address already on screen.
**Send reset link** requests an email. The acknowledgement is the same whether or not an eligible account exists. An active account with a
usable password receives a reset link, including an account whose signup or email verification
is unfinished. The link is valid for ten minutes and one use. Open it on the web, enter and confirm
a new password, then sign in on the
web or return to the app. This also recovers an address registered with a password you do not know.

A successful reset verifies that email, clears old verification codes and signs out every existing
session. Saved signup progress and companies remain on the same account. Recovery does not
reactivate an account, complete signup, change account standing or change company access.

Delivery requires the installation's email sender and worker. Provider acceptance alone
does not establish inbox delivery. The app requests the recovery email, and the emailed
link opens the web password replacement page.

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
([decision](../decisions.md#accounts-and-sessions)).

Choose **Edit** to change your full name or address, then choose **Save**. If you switch to
Account before saving, choose **Leave** to discard the changes or dismiss the warning to
keep editing. These details are self-reported. A Profile save creates no company appointment
or member association. While your account is linked to a member of
a company's register, saving your full name or residential address also updates that register, with
a dated record in its history; an empty field keeps what the register holds. An address can be
postal; Ledova does not require every company administrator to provide a residential address
([particulars from Profile](member-records.md#particulars-from-profile);
[member access](member-records.md#member-access)).

### Settings

[Dashboard](README.md#the-app-at-a-glance) sets the company. Current appointments and member
links determine access.

Settings opens Profile. Choose Account there for security, invitations and appointments.
Data and privacy has its own menu entry. **Settings → Access** groups Member access and Team
where permitted. To accept a company invitation before you have access, choose **Settings →
Profile → Account → Invitations → Company officer invitation** and **Accept**.

**Profile** combines Personal information with permitted Company details. Each editor retains its own
permissions; personal changes do not edit company information, but linked member particulars follow
the Profile change described above.

On the web, **Account** shows **Security** (the password with **Change**), **Terms of Service**,
**Account details** (**Member since**, such as "21 Oct 2026", and **Last login**, including a first
session started by email verification), **Invitations** and **Your appointments**.
Terms shows **Accepted** with the date once you have accepted the current version, or **Review the
current Terms** with **Accept** otherwise, and **Read Terms of Service** opens the public terms.
Earlier yes/no answers do not establish acceptance of a specific version.

In **Invitations**, choose **Accept** to open a [member invitation](member-records.md#accepting-an-invitation)
or a company officer invitation. To return to Account, choose **Not now** for a member invitation
or **Cancel** for an officer invitation. After accepting an officer invitation, choose **Done**.

**Your appointments** lists each appointment with **Show the declaration** where one was
recorded, **Revoke** until it is revoked and **Representative authority** for a company's owner
([appointments](companies.md#team-invitations-and-appointments)). The theme is the **Dark theme**
switch beside Sign out (remembered in this browser with Paper as the default).

**Data and privacy** holds the less frequent actions, in the same rows as Account: each names the
action and what it does on the left, with **Export** or **Delete** on the right.

- **Export data** downloads an account summary as JSON, separate from company-held records
  ([account-data export](../engineering/records.md#account-data-export)).
- **Delete account** ends sign-in and erases the personal profile, preferences,
  device tokens and inbox notifications. Company particulars, documents and history remain
  separate.
  The confirmation explains this scope and requires the current password on web and mobile. A
  refused password leaves the account signed in; successful closure clears account data. See
  [account erasure](../engineering/security.md#account-closure-and-export) for exact clocks.
  Deleting a company is separate ([Deleting a company](companies.md#deleting-a-company)).

Mobile uses the same Settings pages. Terms renewal in Account is web-only. Mobile Security adds
biometric sign-in (such as **Face ID sign-in**) and **App lock**, which asks for biometrics when
you return to the app. **Export** saves or shares a private JSON file. **Data and privacy** also links to the Privacy
policy and Terms of Service. The menu holds **Sign out**
and the **Dark theme** switch, saved on the device.

Next: [company setup](companies.md) ·
[issuing shares](issuing-shares.md) ·
[member records](member-records.md)
