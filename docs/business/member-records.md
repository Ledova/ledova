# Member records and register outputs

[Business processes](README.md) · [Documentation](../README.md)

How members reach their own records, and how a company obtains copies of its register (inspection
copies, certificates, notice figures and the company pack), with the staff procedures done on a
company's written instruction. File formats are in
[output formats](../engineering/records.md#output-formats) and how each output is recorded in
[export records](../engineering/records.md#export-records).

Contents:

- [Outputs at a glance](#outputs-at-a-glance)
- [Member access](#member-access)
- [Inspection copies](#inspection-copies)
- [Certificates](#certificates)
- [Notice figures](#notice-figures)
- [The due list](#the-due-list)
- [The company pack](#the-company-pack)

## Outputs at a glance

Ledova prepares records from the stored register; the company decides whether a request is proper,
executes what needs signing, delivers it and lodges its own notices. Preparing an output creates no
signature, legal determination, delivery receipt, issue, payment or filing
([what stays with the company](README.md#what-ledova-does-and-what-stays-with-the-company)). The
statutory time limits given in each section are the company's obligations, with their sources in
[legal position 6](../legal/positions.md#6-where-and-in-what-form-the-register-is-kept).

A register reader is a person with a current appointment for the exact company holding
administration or any register capability (read, prepare, approve or apply). Ownership,
shareholding, member access and staff permissions give no output authority.

On the web and in the app, **Documents** opens one **Certificates** page for the selected company.
Register readers prepare the company's certificates there; a member who is not a register reader sees
the entries that changed their own holding. Their history lists the most recent change first,
with the signed share count, date and any reversal. A history entry alone does not mean
there is a certificate to download.
**Reports** groups **Inspection copies** and, for company administrators, **Company pack**.
Certificates and Inspection copies show history for one share class at a time. A single
available class opens automatically, as does a valid link to a class. Otherwise use **Share class**
on the page to choose which records to load. The class stays fixed during preparation.

Company certificate records come from share issues and transfers. Copied opening balances and
corrections can explain a holding without creating a certificate. Under **Supporting documents**,
register readers can follow links to the records that hold the files.

- **Shareholders** → person → [Documents](register.md#shareholder-documents) for uploaded
  certificates, shareholder agreements and other attachments.
- **Employee awards** → award for agreements and vesting documents.
- **Share classes** → class → [Class rights](issuing-shares.md#class-rights) for class documents.

Certificate records show the class on each row. Register readers see **Prepare** on eligible entries
and **None due, the entry was reversed** on reversed entries. For register readers, **Filters** opens
shareholder search and certificate status (**All**, **Can prepare** or **Reversed**).
**Apply** filters the full permitted history for the selected class. **Clear** removes search and
status while keeping the class. Members can switch between their own classes. Company pack
covers the company.

| Output               | Who prepares it                        | Where                                       | What Ledova keeps                                        |
| -------------------- | -------------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| Inspection copy      | A register reader                      | **Documents → Reports → Inspection copies** | SHA-256, instruction, request date, recipient, late flag |
| Certificate          | A register reader                      | **Documents** → **Certificates**            | SHA-256 and instruction                                  |
| Notice figures       | Platform staff, on written instruction | Admin, **Register outputs**                 | SHA-256, period and instruction                          |
| Core company pack    | A company administrator                | **Documents → Reports → Company pack**      | Manifest SHA-256, instruction, recipient, per class      |
| Broader company pack | Platform staff, on written instruction | Admin, **Company packs**                    | As for a core pack                                       |

Ledova keeps a fingerprint, not the file. Output records cannot
be rewritten, and each records whether it was produced through the company's pages or platform
admin. Platform staff read them all. **Inspection copies** lists a class's copies to its current
register readers, and **Company pack** lists the company's packs to its current administrators.
Both show only outputs produced through the company's pages, never one produced in admin, such as a
pack produced on a document that compels disclosure, and records made before the route was stored
carry none and are not listed. Each list shows the latest 50. The daily purge applies the
[seven-year retention floor](../engineering/security.md#retention-clocks) (2,557 days) to records
that remain. Deleting a [class](issuing-shares.md#share-classes) or
[company](companies.md#deleting-a-company) removes its output records. A
refused or failed output records nothing, and each output reads one consistent moment of the
register ([decision](../decisions.md#register-outputs)).

## Member access

Member access links one signed-in account to one member of one company's register, so the person can
read their own records. It gives no company appointment or holding
([decision](../decisions.md#member-invitations-and-account-association)).

### Inviting a member

1. On the web or in the app, a company administrator opens **Settings → Access → Member access** in the
   sidebar or menu, or chooses **Invite** under Access to their own records on a shareholder's page.
2. Choose **Invite**, select a named member or award recipient, enter the recipient's email
   and choose **Send**. An award recipient can be invited before any shares are issued
   and sees their own award.
3. Ledova emails an invitation link; neither person needs to copy or enter a code. **Pending** means
   awaiting acceptance, not proof of email delivery. The success notice means the mail service
   accepted the email for sending. A sending failure offers a retry of the same invitation; a lost
   reply can result in another copy of the same email, without another invitation or access grant.

The invitation expires at the displayed deadline, 7 days by default and never more than 30. Until
it is accepted, a current company administrator can delete it from **Member access**, for everyone.
An accepted invitation stays with the access it created, which is revoked instead.

### Accepting an invitation

The email's **View invitation** link opens **Member invitation** on the web. The recipient signs in
or creates an account, then returns to the invitation in the same tab. On web and mobile, choose
**Accept invitation** on Dashboard before the first company, or **Accept** beside **Member invitation**
under **Settings → Profile → Account → Invitations**. Paste the link or its code. The web keeps a
valid code through sign-in and account setup.

Review the company, member, email and deadline before choosing **Accept**. Opening the link alone
grants no access. The verified email must match. Acceptance links one current account to one member
in that company. **View my records** opens that company on Dashboard, including for an employee
with an award and no shares.
An expired invitation, a changed recorded identity for the member, a revoked appointment of the
inviting administrator, another person's account or a conflicting association is refused.
Accepting brings the company's register up to the person's Profile in the same step: their full name
and residential address replace the recorded ones, dated today, unless they match already
([particulars from Profile](#particulars-from-profile)).

### What a member can read

An accepted member reads their own share-class balances, the entries that changed their holding, and
their employee-award terms, original vesting, endings and referenced reversals with net vested,
issued, ended and remaining quantities. Other members' identities, private company decisions,
financial documents and other members' parts of an entry are never shown. An award is an
entitlement, not a holding. Their recorded name and residential address come from their own Profile
while the link is current ([particulars from Profile](#particulars-from-profile)).

The web **Dashboard** is one Ownership browser for all of the person's company relationships.
[Choose the company on Dashboard](README.md#the-app-at-a-glance); Documents and Profile use that
selection. The overview brings the person's own shares and permitted company
information together, without switching workspaces or profiles. Company and class selections stay
in the address, with a breadcrumb and browser Back/Forward. Shares and percentages from unrelated companies are never combined.

A company administrator can enable **Share ownership overview with members** in Settings → Profile →
Company details, with **Edit**. It starts off. When enabled, the selected company's overview shows its issued-share
total, shareholder count and share classes, alongside the member's own quantity and percentage
within each class. For example, if a class accounts for 15 of 375 shares, its code sits beside
**4.00% of all shares**. A member holding 10 sees **You hold 10** and **66.67% of class**
under the 15 issued shares. Selecting the class shows their position without reading other holders.
The company retains who last changed the setting and when. The overview shares no other holder's
name, identifier, address, award, documents or entry details and grants no company appointment.
Turning sharing off or losing current association access removes the shared figures. Without that
sharing, the overview shows only the person's own shares by class. Incomplete or unopened registers
withhold complete company totals and the company ring. The company's legal register and lawful
inspection arrangements remain with the company.

These charts count issued shares, not voting power or value; different classes can carry different
rights. Class-rights disclosure remains separate work. Mobile **Dashboard** shows the same overview
for the selected company, with the class card and the member's awards; **Switch company** chooses
among the person's companies. The Dashboard keeps employee awards separate from holdings.
Each award shows the original promise and its nonzero quantities, including ended rights.
**Issued from award** is the cumulative number issued through that award. A transfer changes
the holding while leaving that figure unchanged. Use the class balance for current ownership.

For multiple awards, the heading and details control use the same list number, even when
filtering by class. These numbers describe the current list and can change when records are
added. Expand an award to see vestings, reversals and ended rights in date order, followed
by the terms and vesting schedule. The company records vesting separately from the schedule.

**Settings** → **Profile** shows the person's own Personal information, and Company details for a company
administrator; it has no card for how a company's register records them. The entries
that changed their holding in each class are in **Documents** → **Certificates**. On the web and on mobile, a class card's **Certificates** opens
the same page for that class. If its history is temporarily unavailable, the member can
retry it or choose another class. Ledova hides the failed history, including cached entries.
Unverified access still blocks the member record.

### Particulars from Profile

While the link is current, the register takes the member's name and residential address from their
Profile ([decision](../decisions.md#member-invitations-and-account-association)). Saving a
full name or residential address on Profile updates every company register the person is linked to,
in the same save: each records one particulars change dated today (UTC), with the particulars it
replaced, marked as provided by the member. A Profile field left empty keeps what the register holds,
saving unchanged details records nothing, an address over the register's 1,000 characters is
refused, and the member gets no notice. The company cannot change those particulars itself while the
link is current; it sees that the member keeps them up to date in their Ledova profile, and a
register import records the member's holding without changing their name or address. Once the link
ends, by revocation or because the account is deleted or loses its verified email, the register
keeps the last particulars and the company changes them again with an ordinary [particulars
change](register.md#changing-a-members-particulars).

The register follows a Profile save, not every change to the Profile. A link
that lapses because the account's email is no longer verified, and later becomes current again, keeps
any particulars change the company made meanwhile until the member next saves their Profile. Like a
company's change, a member's change makes the company's pending grants, allotments and transfers that
captured their earlier particulars stale (`member_particulars_changed`), so the company rejects them
and prepares new ones.

Members already linked when this was installed were brought up to their Profile once: each register
whose name or address differed from the member's Profile recorded one change of the same kind, dated
that day, using only the Profile fields that were filled in.

### Share-event notifications

A member with a current association receives an ordinary notification when shares vest under their
award, and when the company applies a grant or allotment that issues shares to them (an award's
shares included). Each one names the company (and the class, for an issue) but no quantities,
because notifications can show on a locked screen. On web and mobile, a vesting notice opens the specific award’s
details on Dashboard. An issue notice opens the member’s share class in Certificates, even when
the member also manages the company. If access has ended, the app explains that the record is
unavailable. A **Certificate ready** notice sent before certificate requests were removed stays in the inbox and
opens nothing, and so does a notification of a company notice sent before Notices were removed.
Nothing is sent for a revoked association, for changes recorded before the member accepted an
invitation, for transfers or for a change to their particulars.

### Revoking member access

A company administrator opens **Settings → Access → Member access** in the web sidebar or the app's
menu and chooses **Revoke** on the person's row under **People**, supplying a reason for that
action, then confirms it; relinking needs a new invitation. Revocation stops the person's own-record access.

**Member access** shows **People** and **Invitations**. The rows keep names and relevant details
together; internal references stay in the audit records. Task fields open only when needed. Web
reads update on entry and after a completed action, without idle polling or focus/reconnect
refreshes; a failed read offers a retry.
Every action rechecks the person's account, session, association and the company's authority; a
failed refresh hides cached private records, and an uncertain reply is recovered against the
original request
([when the outcome is uncertain](README.md#when-the-outcome-is-uncertain)).

## Inspection copies

Anyone may ask a company for a copy of its register, and the company must provide it within 7 days
of a proper request (s173(3)). A register reader prepares the copy (platform staff cannot); the
company decides whether the request is proper and how to deliver it.

The copy is the register CSV plus the request's details and whether it was produced more than 7
days after the request ([format](../engineering/records.md#inspection-copy-format)). Days are
counted in Sydney's calendar. No state or territory capital's date is ever ahead of Sydney's, so
for a company elsewhere the late flag can only err towards late, and a request dated that
company's today is never refused as a future date. The flag counts calendar days and does not
extend a limit that ends on a weekend or public holiday, which also errs towards late.

### Preparing an inspection copy

1. Keep the company's written instruction, noting its reference, the request date and the
   recipient.
2. On the web or in the app, open **Documents → Reports → Inspection copies** for the selected company and
   choose the share class. Its prepared copies come first; choose **Prepare** below
   them and enter the reference, recipient and request date (typed as `YYYY-MM-DD` in the app).
3. Choose **Preview**, check the request, then **Download**. **Edit** keeps your entries and
   requires a new preview. **Cancel** discards the draft and preview. **Prepare** starts a
   fresh request, even for the same class.

The file is `register-<symbol>-inspection-copy.csv`; the app hands it to the phone's share sheet.
A register with no opening, a request date after today and a blank field are refused. If the
register or the person's appointment changes after the preview, confirmation is refused and the
person previews again. Editing, closing, changing account or class, and refreshing the register
retire a prepared request, and a failed preview delivers no file.

## Certificates

A company must have a certificate ready within 2 months after an issue and 1 month after a transfer
is lodged (s1071H). A register reader requests the unsigned file for the company;
the company executes and delivers it, and platform staff do not prepare certificates
([decision](../decisions.md#register-outputs)). Members do not request certificates through
Ledova: the issue or transfer starts the company's duty, and a member who needs one, such as a
replacement for a lost or destroyed certificate (s1070D), asks the company
([decision](../decisions.md#register-outputs)).

### What a certificate shows

Only an issue or a transfer has a certificate. The PDF has a page for the member the entry moved
shares to (the allottee or transferee) and, for a transfer, a balance certificate for the transferor
when they still hold shares. Pages are numbered from the entry, moved shares first (12-1, 12-2),
with no separate counter. Each page shows the company and its ACN, the share class, the member's
name and residential address, the shares it certifies with the amount paid and the amount unpaid on
them (s1070C), the member's holding in the class after the entry, and the entry's number, ledger
date and fingerprint, then an unsigned execution block. The company event date is shown separately
where recorded; a retained unknown date stays not recorded.

A page states an amount only where the register records it for exactly the shares the page
certifies, and otherwise reads Not recorded. An
[external allotment](issuing-shares.md#external-investor-allotments)'s page gives its consideration
as the amount paid and 0.00 unpaid, because only fully paid allotments, with the company's recorded
receipt of the consideration, are supported. Any other issue, such as a non-paid grant or an award's
grant, records no amount paid. The register keeps amounts for holdings and for copied allotment
history, not for each share, and does not track which shares a transfer moves, so a transfer's page
and the transferor's balance certificate read Not recorded. Where a page reads Not recorded, the
company completes the amounts before executing the certificate. Amounts are printed as the
register's are, without a currency ([amount paid](register.md#amount-paid-and-date-entered)).

Holdings are those immediately after the certified entry, so later entries do not change them;
names and addresses are those the register gives when the certificate is prepared. Preparing the
same entry again gives the same file while the register and particulars are unchanged.

The whole certificate is refused when a member has no name or residential address on record, the
entry is not an issue or transfer in the class's register, or a retained compensating correction has
since reversed the entry (the refusal names that correction).

### Preparing a certificate

1. On the web or in the app, open **Documents** → **Certificates**, select the share class and
   choose **Prepare** on the issue or transfer row.
2. In the focused main-page form, choose **Preview**. Check the share class, share movements,
   dates and PDF page count. Choose **Download** to generate
   the unsigned file (the app hands it to the phone's share sheet), or **Cancel** to close the form. The download action records the requester
   and an instruction linked to the exact ledger entry automatically; no reference needs typing.
   The form keeps the privacy and signing reminder visible; the company arranges execution and
   delivery.

A register change after the preview invalidates it, and the appointment is rechecked before the
fingerprint is recorded.

## Notice figures

A company notifies ASIC of a share issue within 28 days (s254X), and a proprietary company notifies
changes to its members and share structure with that notice or otherwise within 28 days (s178A,
s178C and s178D). Platform staff prepare the figures in admin, only on the company's written
instruction. The company, or the accountant who lodges its notices, decides which notices they
support and lodges them: Ledova prepares figures, not a notice, and names no ASIC form
([decision](../decisions.md#register-outputs)). Moving notice figures to company appointments is
not built.

### What the figures contain

The figures cover every issue, transfer and retained compensating correction entered on or after the first day of the
period the company asks for, up to the register's latest entry: each entry's signed change for
each member it changed, the class's issued shares, members and total amount paid at the latest
entry, and each changed member's particulars, shares held (0 for one who no longer holds any) and
amount paid then ([format](../engineering/records.md#notice-figures-format)). The CSV separates the
register entry date, company event date and actual recorded timestamp; an unknown company date is
not inferred from the entry date.

The opening is never listed. An issue row gives an [external
allotment](issuing-shares.md#external-investor-allotments)'s consideration as its amount paid, and
any other issue row reads `not recorded`. Amount paid reads `not recorded` where Ledova cannot
establish it exactly, as for shares received by transfer, and never reads zero for an unknown
amount; the class total reads `not recorded` unless every current member's amount is established. A
transfer or retained compensating correction carries no amount paid. Names and addresses are those the register gives when
the figures are prepared, and an unidentified member is printed as the register prints them, not
refused. A period with no entries lists none.

### Preparing notice figures

You need **Can change register outputs**.

1. Keep the company's written instruction, and note its reference and the period's first day.
   Start the period no later than the stored entry date of the first entry the company has not yet
   notified; an older entry's UTC recording day can be the previous day in a Sydney morning.
   [The due list](#the-due-list)
   shows every entry no figures cover yet.
2. In **Admin → Tokens → Register outputs**, find the share class and choose **Prepare notice
   figures**.
3. Enter the first day of the period and the instruction's reference, then choose **Prepare and
   download**.

The download, `notice-figures-SYMBOL-DATE-to-N.csv`, runs from DATE to register entry N. Check it
against the instruction and give it to the company unchanged. The page refuses, recording nothing,
when the class has no applied opening, the first day is after today in Sydney's calendar or a field
is blank. Each preparation is recorded once in **Admin → Tokens → Register exports** (kind **Notice
figures**); `sha256sum` on the download confirms its SHA-256.

## The due list

The **Register outputs due** page in admin shows platform staff every certificate and set of notice
figures still due across all companies and classes, earliest known due date first, then by company,
class and entry number. Rows with unknown deadlines follow the dated rows.

- **Certificates.** Each issue or transfer entry not reversed by a retained compensating correction is listed until a certificate is
  recorded for its number. An issue's is due two calendar months after its recorded company issue
  date. A transfer's is due one calendar month after its lodgement date when the company recorded
  it, or otherwise after its register date.
- **Notice figures.** Each such issue entry, and each such transfer entry of a
  proprietary company, is listed until figures cover it: figures whose period starts on or before
  its ledger date and that run to its number or later. For a company-dated issue or direct transfer,
  they are due 28 days after the company event date.

An older issue or direct transfer with no retained company event date stays listed with an unknown
event-based deadline and overdue status. Its ledger date is not treated as the company's legal event
date. A direct-transfer certificate still uses its retained lodgement date.

A calendar month ends on the same day number, or the month's last day when shorter, so 31 January
plus one month is 28 or 29 February. An item is overdue once its due date is before today in
Sydney's calendar. Openings, copied opening corrections (`mirror_correction`) and retained compensating
corrections (`correction`) are never listed.

The list stores and records nothing, and knows what Ledova prepared, not what the company lodged or
delivered: an output produced elsewhere, or a certificate the company does not need, stays listed,
and an entry whose output record was purged after the retention floor is listed again.

### Working the due list

You need **Can change register outputs**.

1. In **Admin → Tokens → Register outputs**, choose **Register outputs due**.
2. Read each row's company, class, entry, kind and ledger date, what is due, the due date and
   whether it is overdue.
3. Tell the company what is due and when.
4. For notice figures, on the company's written instruction, follow the row's link and
   [prepare the notice figures](#preparing-notice-figures). A certificate row has no link and
   reads **Certificate (company register)**: the company prepares it in Documents.

## The company pack

The company pack is the one archive in which a company's records leave Ledova: for the company's own
administration, for a provider that takes over its register, or in answer to a lawful information
request ([privacy and portability](../product.md#privacy-and-portability);
[decision](../decisions.md#register-outputs)). Its figures are records with stated limits, not proof
of a bank payment or a lodged ASIC filing.

### What the pack carries

- The company and the evidence copy each register change relied on.
- Every share class with its register: the register CSV, every entry with the fingerprints that
  chain it, former members with the date s169(7) keeps each until, and the certificates and notice
  figures still due.
- The company's decision records: imports, particulars changes, grants, transfers,
  employee awards, vesting, entitlement endings and vesting reversals, external agreements,
  contributions and allotments, each with who prepared and decided it, under which appointment,
  and any supporting file Ledova retained, with the appointments they relied on
  ([which records carry files](../engineering/records.md#company-decision-records)).
- Each class's company-supplied rights descriptions and linked evidence, with every revision,
  actor, appointment and recording time. Earlier plain-text document references are retained as
  text, separate from the supporting files.
- A README that explains the files and how to check them.

The README ends with the owner's statement of what the pack grants
([decision](../decisions.md#register-outputs)). The file layout is in
[company pack format](../engineering/records.md#archive-and-manifest). The current format is version 4. Already-produced packs keep their recorded version and digest;
version 3 packs vary in which later-removed fields they contain
([archive compatibility](../engineering/records.md#archive-and-manifest)).

### What never leaves, and why

Of a member, only what the register holds leaves: name, residential address, holding and identity
source.

| Excluded                                              | Why                                                                                                                                                                                                                |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Members' account email                                | Separate account data, not the register's particulars ([position 10](../legal/positions.md#10-privacy))                                                                                                            |
| Records of who took register outputs                  | Ledova's audit; the company sees records of its own inspection copies and packs only, never of an output produced in admin ([position 2](../legal/positions.md#2-section-168-who-is-obliged-to-keep-the-register)) |
| The company owner's email                             | Contact details of a platform account, not company records                                                                                                                                                         |
| Ledova's source code                                  | The software licence is noncommercial; the pack carries the owner's statement ([position 5](../legal/positions.md#5-software-licensing-and-commercial-permission))                                                 |

No file is built from these areas except the register's own particulars, and the only stored files
the pack opens are evidence copies. Platform account numbers leave only in the retained audit
fields: `company_mandates.json` decision and fact records carry the number of each person who
prepared or recorded one, made one of its decisions, or held an appointment it relied on
(`prepared_by_id`, `decided_by_id`, `recorded_by`, `appointee_id`); `class_details_history.json`
and `class_rights.json` carry `recorded_by_id`; `member_documents.json` links carry `recorded_by`;
and the fingerprint input of each register entry carries the number of the account that recorded
it, without which it cannot be checked.

### Producing a core pack

A company administrator produces the pack in **Documents → Reports → Company pack**, at company scope.
On the web and in the app, the prepared packs come first; choose **Prepare** below them
to open the form, enter the company's written instruction and the recipient, then choose
**Download**; the app hands the ZIP to the phone's share sheet. The appointment is
checked again before the pack is recorded.

This route produces only a complete core pack: every share class has an opened register. Such a
pack carries its decisions, awards and their vesting, endings and reversals, external agreements,
contributions and allotments with their original supporting files. Anything else refuses the whole
download rather than silently leaving records out, and the company asks platform staff for the
broader pack.

### Producing the broader pack in admin

Platform staff produce the full pack only on the company's written instruction naming who it is
for, or on a document that legally compels disclosure, referenced in its place
([decision](../decisions.md#register-outputs)). You need an active staff account with **Can change
company pack** and **Can view company pack**; company permissions include neither.

1. Keep the instruction or the compelling document, and note its reference and who the pack is for.
2. In **Admin → Companies → Company packs**, find the company and choose **Produce a company pack**.
3. Enter the reference and the recipient, then choose **Produce and download**.

The download, `company-pack-ACN-YYYYMMDDTHHMMSSZ.zip`, is named for the moment the records were
read, in UTC. It carries members' names and residential addresses, decision-makers' names and the
company's evidence copies: give it unchanged to the recipient the instruction names.

### Recording and refusals

Each pack is recorded in **Admin → Tokens → Register exports** as kind **Company pack**, once per
share class and only once the archive is complete. Either route refuses, and records nothing, when:

- the company has no share classes or a field is blank;
- a register entry no longer matches its stored fingerprint (the refusal names the class and entry;
  do not produce a pack until the register
  [verifies](../operations/recovery.md#verifying-stored-records));
- the stored files it would carry exceed 256 MiB (the refusal names the total; background
  production is not built until a real pack exceeds it);
- a document's or evidence copy's file is missing from private storage, or a stored file no longer
  matches its recorded SHA-256 (the refusal names the record: restore the file and find out how it
  changed first).

### Checking a pack

Unzip the pack and compare the SHA-256 of `manifest.json` with the recorded digest; the manifest
lists the SHA-256 of every other file. A reader then checks the register offline with a JSON parser
and SHA-256, as the README describes: each entry against its fields, each link to the entry before
it, the last fingerprint against the manifest, and the entries replayed into the current members.
The same checks work for version 3 and version 4 packs. No offline checking tool ships with Ledova.

### Limits of the pack

What a recipient should know (the builder's own limits are in
[technical limits of the pack](../engineering/records.md#technical-limits-of-the-pack)):

- The README's recipe checks the current members against the entries, not the supply summary or
  the former members, which come from records the entries do not carry.

Next: [the register of members](register.md),
[legal positions](../legal/positions.md) and
[register output formats](../engineering/records.md#output-formats).
