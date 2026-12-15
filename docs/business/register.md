# Register of members

[Business processes](README.md) · [Documentation](../README.md)

How a company keeps the register of members of each share class in Ledova, and what the web Ledger
page shows; of the register administration, the mobile app has the Ledger overview, each share class's
page, Activity, Issue shares, Transfer shares, Corrections, Shareholders, a shareholder's page, the Employee share
scheme with each award's page, and Member access
([decision](../decisions.md#clients-and-api-types)). It is for company representatives,
product owners, support staff and engineers learning the domain. Issuing shares is in
[share classes and issuing shares](issuing-shares.md); copies, certificates and member access are in
[member records and register outputs](member-records.md).

Contents:

- [The register and the company's records](#the-register-and-the-companys-records)
- [Who runs what](#who-runs-what)
- [What the register records](#what-the-register-records)
- [Opening a register](#opening-a-register)
- [Changing the register after the opening](#changing-the-register-after-the-opening)
- [The Ledger page](#the-register-page)

## The register and the company's records

Ledova keeps one stored register per share class, an ownership mirror of records the company keeps
itself ([what stays with the company](README.md#what-ledova-does-and-what-stays-with-the-company);
[why](../decisions.md#existing-register-mirror-and-simple-setup)). It lists current members with
their holdings, the issued shares and former members.

One member ID serves every class of a company, and names never merge members.

A register is opened once, by an import of the company's records; until then it has no members and
no inspection copy. Every later ownership change is a register entry the company records.
Production retention of evidence, and undoing a mistaken opening import beyond the bounded
correction, are decided before real data is admitted.

## Who runs what

The company runs its register through its appointees
([how a company decision works](README.md#how-a-company-decision-works);
[capabilities](README.md#company-capabilities);
[why](../decisions.md#company-run-register-authority-and-evidence)). Platform staff see imports and
corrections in admin as read-only history; particulars changes have no admin page.

### Company evidence

Every change except a [particulars change](#changing-a-members-particulars) rests on evidence the
company provides ([company-provided evidence](README.md#company-provided-evidence)). The authority
document behind a transfer is a director resolution naming the approving director. Uploads are PDF,
PNG or JPEG files within the upload limit (10 MB by default); evidence downloads are not logged.

## What the register records

### Register entries

Every change is an entry:

| Entry, as the app shows it | What it does                                                                     |
| -------------------------- | -------------------------------------------------------------------------------- |
| Opening state              | Records the holdings when the register was opened, even if there are none        |
| Issue                      | Adds a positive whole number of shares to one member                             |
| Transfer                   | Moves shares between members; issued shares do not change                        |
| Cessation                  | Removes a member's entire holding in this class; no current workflow records one |
| Compensating correction    | Exactly reverses every change of one earlier entry; none is made any more        |
| Copied opening correction  | Records the exact difference when the company corrects the opening's records     |

Entries are never edited, and each is linked to the one before, so altered history is detected when
the register is verified ([the entry chain](../engineering/records.md#entries-and-the-hash-chain)).
A company can [delete an issue, transfer or correction](#deleting-a-register-entry); the later
entries are then linked again. Shares are whole numbers,
no change takes a holding below zero, and emptying a holding leaves a zero position. A cessation
covers this class only. Entries name members by member ID, keeping names and residential addresses
as particulars.

New grants, investor allotments and direct transfers require the company to supply the actual issue
or transfer date. It is separate from terms, agreement, receipt, signing and lodgement dates and
from Ledova's immutable preparation, approval and recording timestamps. The company date must be no
later than today (UTC) and no earlier than the applicable opening or latest effective event; an
earlier event means deleting the later entries and recording them again, or, before the opening,
correcting the copied opening. The normal path does not replay history.

Review, details and history show the supplied company date separately from the ledger date where
they differ. Older records and hashes remain unchanged: an unknown company date is shown as not
recorded, never inferred from an older ledger date. An old pending grant, allotment or transfer with
no company date can still be read or rejected; it needs rejection and preparation again before any
new effect.

### Members, holder types and identity

A register row is a member with a positive holding, its percentage taken of the class's issued
shares. Holder types:

- Member: the company has recorded the member's particulars.
- Unidentified: no particulars are recorded, so no name is shown.

A member's name and residential address are the particulars of the import or particulars change with
the later "as at" date (or applied later, on a shared date), shown as "Recorded register
particulars". A member linked to a Ledova account through an invitation changes their own recorded
particulars from their Profile
([particulars from Profile](member-records.md#particulars-from-profile)). An email address is never
used as a member's name.

The shareholder table shows no residential address; addresses appear on a shareholder's page for
someone with a current register appointment, in recorded outputs such as inspection copies, and in the
import, particulars-change, grant, transfer, allotment and award records.

### Amount paid and date entered

Allotments give consideration, not membership. Amount paid is shown only where Ledova can establish
it exactly: zero never stands for an unknown amount, and non-paid terms establish none. New opening
snapshots leave the current holding's amount paid unknown: optional historical allotments do not
establish it. Earlier recorded imported amounts remain unchanged. An imported amount paid holds
while the holding is unchanged since the import, plus the AUD consideration of later external
investor allotments (blank stays blank; a member the import did not carry shows the consideration
alone); any other later entry for the member, such as a non-paid grant or transfer, blanks it. An
import records amounts paid and unpaid as the company enters them from its records, without a
currency, so the register cannot name a single currency for them. A certificate states the amounts
paid and unpaid on the shares it certifies, not on the holding, and only where the register records
them for exactly those shares
([what a certificate shows](member-records.md#what-a-certificate-shows)).

Date entered is when the member went from no shares to some. A member the import carried in shows
the import's date entered while their holding continues, and later issues and transfers leave it in
place. A member who entered through a later entry keeps the date the register gives.

### Former members

A member who falls to zero keeps a former-member record of their particulars and holding at exit; a
return keeps the member ID and records the return date. Exit and return use the actual recording day
for a company-dated change, so an earlier company event date or backdated correction cannot shorten
retention or date a return before the exit, and particulars edits and invitations do not reset the
exit clock.

An import records former members from before Ledova. They must have ceased no later than the
import's register date and within the retention period, and are purged on the same clock from the
date they ceased.

Only current register appointees and the operator read former members, under
Former shareholders on Shareholders and on a former member's own page; register appointees also see
them, with residential addresses, in inspection copies. Particulars are
kept while a person is a member and for the retention period after they last held shares, at least
seven years, then purged for good ([retention](../engineering/security.md#retention-clocks)). The
clock runs from the person's recorded positions, so when the only class someone held is deleted,
their particulars stay until the company deletes that person or the company.

## Opening a register

### Bringing in existing records

An import mirrors the company's records for one share class. It is the opening, creating the
members, the Opening state entry and their particulars together. An import never changes the name or
residential address of a member linked to a Ledova account: their holding and everything else the
import records are applied, and the register keeps the particulars from their Profile
([particulars from Profile](member-records.md#particulars-from-profile)). Register setup is on the
web and, at phone width, in the app:

1. Open **Ledger** → [Share classes](#the-register-page). Choose **Add share class** for a new class.
   To resume a saved review, open its **Continue setup** row instead. On confirmation the web
   Dashboard keeps the selected company in the URL. **Corrections** also offers **Bring records** under Opening records for the selected
   class. **Issue shares** and **Transfer shares** offer **Set up your ledger** for an unopened
   class.
2. **Share class**: continue the selected unfinished class, or choose a common class (Ordinary
   ORD, Preference PRF or Redeemable preference REDP, ASIC's codes), which sets the class name, code and type, or Another
   class with the company's own name, code and type. A common class whose code the company already uses is not
   offered, and the first one left starts selected. Another class's name, code and type and the record date sit together in the first step of one **Ledger setup**
   card. **Edit** and **Delete** join Cancel/Continue in its bottom footer only on the Share class step.
   Existing class details use the inline editor where permitted. A current preparer sees disabled
   Edit with the server's reason when they are locked; saving those details is
   separate from confirming the copied opening. Only a current company administrator or preparer can
   [create a class](issuing-shares.md#share-classes). Preparation access alone leaves company
   Settings private and does not change the person's account role or landing page.
   **Continue** opens [Class rights](issuing-shares.md#class-rights), where an administrator can
   save the company's existing terms separately. Continuing to Shareholders without saving rights
   records no assumed terms.
3. Shareholders, one at a time: choose a recorded person or New person
   ([choosing a person](#choosing-a-person); names never link records, and existing names and
   addresses are kept), then enter from this
   class's records the name, residential address, original date entered and **Current shares held**.
   Use **Use record date** only if that was also the first entry date. Enter a positive whole number of shares.
   **Allocation history** optionally copies available dates, quantities and paid/unpaid amounts;
   these historical quantities need not equal today's holding after transfers or cancellations.
   New records leave beneficial
   ownership **Not recorded**, with no ownership question or reference inputs; existing answers and
   references stay with saved records and corrections. **Documents** optionally attaches one or more
   files to this shareholder and share class, each with **Category** and **File** fields
   ([supporting documents](#shareholder-documents)).
   **Add allocation** and **Add document** sit beside their respective section headings. One allocation is open
   for editing at a time. Adding another checks the current entry,
   folds it into a date, shares, paid and unpaid summary, and opens any unfinished entry or a new one.
   **Edit** and **Remove** sit beside a collapsed summary; an open entry has **Remove** below its
   full-width fields. Unfinished input is kept when switching entries. Entries do not collapse while typing.
   **Add**, or **Save** when editing, finishes the shareholder and any history
   entered. Removing the final entry leaves no copied history. History never sets
   or limits current holdings. New paid/unpaid fields start at zero; clearing either records zero,
   and fully paid means nothing remains unpaid. Existing unknown amounts remain unknown.
   For a genuinely unopened class with no issued shares or earlier members, leave the draft empty to
   record its empty opening.
4. Review the record date, shares held and shareholders, one line each, then a compact row for each
   shareholder with particulars under **Allotments** (**Show allotments** in the app).
   Review also shows the recorded Class rights; their separate save is not a new rights decision
   made by confirming the ownership snapshot.
   Confirm loads a fresh preview and records approval and application together; an appointee who may
   only review records the approval for another to apply.

The register API also accepts an empty opening with no current or former members for a genuinely
unopened class. It retains the same company confirmation and separate approval/application, records
an empty Opening state and creates no shares or shareholders. It cannot replace a populated opening
or erase records through a correction. The first subsequent approved issue uses the same register.
Setup checks current class and register metadata before allowing the empty draft; incomplete entered
rows still need correction or removal.

Inviting members is optional ([member access](member-records.md#member-access)). Unsaved edits are
kept only in the open page and are lost if you leave it. After a failed or uncertain response, use Recover saved records or Recover
confirmation in setup ([uncertain outcomes](README.md#when-the-outcome-is-uncertain)); another
appointee can resume review or confirmation without preparation access. The step headings above the
form move between Share class, Class rights, Shareholders and Review on both clients.
Going forward, from a heading or **Continue**,
checks the current step first, and reaching Review saves the draft, so there is no separate save
button. **Cancel** on Review leaves the saved draft available to resume. Choosing Share class,
Class rights or Shareholders on Review retires the saved draft for editing and needs
preparation and rejection authority. After retirement, the selected step opens with the copied
date and shareholder details retained; Class rights and Shareholders each open the selected step.
Saved drafts retain whether each person was explicitly entered as new or selected from company
records, so reopening a new person's editor needs no second selection. The server validates that
choice against the company records. Older drafts without this choice still require an explicit
selection when the person cannot be matched; an unavailable existing person is never assumed new.

Award recipients without shares appear in the same list as members, marked as such. Select the
exact company recipient to keep their ID, current particulars and any accepted member access; enter
their source membership date, current holdings and any optional allotment history yourself.
Changed, unavailable, conflicting or
foreign identities block preparation, review or application; names alone never join people. A first
copied holding records an opening balance, not an award-linked issue.

Imports from setup are attributed to "Company-provided share records", with a snapshot naming the
company, record date and preparer. Confirming is the company's confirmation that the records are its
own, not a new director resolution. **Company source copies** optionally holds a register copy and ASIC
extract, kept without being read. Fresh setup asks for neither former shareholders nor ASIC
comparison figures. Earlier former-member records remain in saved snapshots, review and history;
an inherited **Earlier ASIC comparison** is read-only, with **Leave out ASIC comparison** available
when revising it. There is no document import: shareholders are entered by hand. Earlier imports keep their evidence and
authority, and fields their snapshots lack stay unknown.

An import is refused when the class already has an applied import, and when a former member ceased
after the register date or before the retention period.

### Shareholder documents

On web and mobile, each shareholder can have optional Share certificate, Shareholder agreement,
Subscription agreement or Other supporting document attachments. Add them in the shareholder form
while setting up the ledger, or afterwards from the shareholder's page. That page keeps the person
fixed. **Add** opens Category and File together. Choose a class before picking files if the person
holds several. **Add document** adds another file for that class. Remove all chosen files to
change class. If a later file is refused, the form counts saved documents and keeps only the
remaining files for editing. If the result is uncertain, recover the original save before editing.
Class pages do not duplicate these attachments.

Each attachment belongs to the company, person and share class; a setup attachment also keeps its
source opening record. Recording existing holdings creates no historical share issue. For a
preparer viewing a person without a recorded holding, **Add** is disabled with the reason
**Record a shareholding before adding documents.** Class-wide governing documents belong with
[Class rights](issuing-shares.md#class-rights); company source copies belong to the whole opening
and remain separate.

Files and their record links are kept, with the uploader, appointment, category and file
fingerprint, until a current preparer deletes the attachment. Later uploads add attachments without
overwriting stored files. One stored file can support several linked people without duplicating its
bytes. **Delete** on an attachment, after one confirmation, removes that link for everyone; the
stored file goes too unless another attachment or record still uses it. An attachment added while
bringing records in stays listed in that opening record, but correcting the copied opening leaves it
out once deleted. Records naming a deleted attachment can't be prepared, approved or applied; upload
the file again to re-attach it.
Current company register readers can download them; they are not shared automatically with members
or published. A category describes the company's attachment: uploading a Share certificate neither
generates nor verifies one, and an attachment does not replace an issue's required approval,
agreement or receipt evidence.

### Correcting the copied opening

On the web or in the app, under **Ledger → Activity → Corrections**, under Opening records, choose Correct copied
opening to replace the latest applied import's shareholder rows in full, in the same forms and
keeping each member ID, with a current source and a reason. Applying keeps the earlier snapshot,
decisions and opening entry, adds a Copied opening correction entry for the exact difference (none
when only particulars change) and records the new particulars. It is refused once the class has
later share activity, or once anyone in the company has been invited to member access, linked to an
account or had a particulars change recorded, because a member's particulars belong to the company
rather than to one class; the company then resolves its records and uses the supported workflow. The correction starts
from the copied rows and the attachments they still have; attachments deleted since are left out.

## Changing the register after the opening

### Deleting a register entry

A mistaken issue, transfer or correction is deleted rather than reversed. On the web or in the app,
under **Ledger → Activity → Corrections**, a current preparer chooses **Delete** at the end of the entry's row and
confirms once; it can't be undone. The entry goes with the record behind it: the allotment with its
agreement and receipt, the grant, the transfer or the correction, with their approvals and any
cessation the entry recorded. Particulars it recorded stay with the person, and its evidence stays
on file. Later entries move up one place and holdings are recalculated. To record it again
correctly, issue or transfer the shares as usual.

A delete is refused, naming the later entry to delete first and the people it records, when a later entry would take a holding
below zero or would no longer end or bring back a holding as recorded. A corrected entry is deleted
after its correction. The opening can't be deleted (delete the share class to start again), nor can a
copied opening correction (correct the copied opening again).

Compensating corrections are no longer made. One recorded earlier stays in the history as a
**Compensating correction** entry naming the entry it reverses, and can be deleted like any other
entry; its record, decisions and evidence stay in the [company pack](member-records.md#the-company-pack)
until then. Corrections that never changed the register, still waiting for a decision or rejected,
were removed when the workflow was retired.

### Changing a member's particulars

The company keeps the names and residential addresses of members without a current Ledova account
link up to date. A linked member keeps their own up to date in their Ledova profile, and each save
records a particulars change provided by the member
([particulars from Profile](member-records.md#particulars-from-profile)). For them the shareholder's
page shows "They keep their name and address up to date in their Ledova profile." instead of
**Change particulars**, and the company's edit is refused until the link ends.

1. Open the shareholder's page from **Shareholders** (Details), or an award recipient's from
   Recipient details on their award's page, and choose **Change particulars**.
2. The page re-reads the member's current recorded name and residential address and starts the form
   with them. Change the name or residential address, optionally give a reason, and choose
   **Save**.
3. The change applies at once, dated today (UTC), and opens on its record in **Ledger → Activity → Corrections**, which reads Name changed, Address changed or Name and address changed, with the
   particulars before and after in its details. In the app it returns to the shareholder's page,
   which shows **Particulars changed.** The change is also listed under Corrections.

**Change particulars** is offered to an administrator, or to an appointment holding prepare, approve
and apply: whoever could already finish a change alone
([decision](../decisions.md#member-invitations-and-account-association)). There is no supporting document, approval
or application step, and the member is not notified.
Each change is kept with who made it and when, its reason if given, and the particulars it
replaced. A change is refused if the recorded particulars changed after the form read them (read
them again and retry), if it changes neither the name nor the address, while the member's account
link is current, or for a member who has held no shares in the company for the retention period.
Names take up to 255 characters, and addresses and reasons up to 1,000.

The latest "as at" date wins between imports and changes
([identity order](#members-holder-types-and-identity)), so a later import replaces a change's
particulars, except a linked member's, which only their Profile changes. Changes made
before 1 November 2026 were prepared with a supporting document, then approved and applied. They are
kept with their documents and decisions, and one never applied shows as Prepared, not applied or
Approved, not applied, with no action.

### Non-paid transfers between members

A company can record a genuine non-paid transfer between members of an opened register. It creates
no account, payment or application.

1. On the web or in the app, open **Ledger → Activity → Transfer**, choose the class if asked, then **Transfer**, or
   open **Transfer** on a holding on the shareholder page, which chooses the transferor.
2. In **People and shares**, choose the transferor, recipient and shares
   ([choosing a person](#choosing-a-person)), and give the company transfer date. An
   existing company recipient keeps their member ID, including someone holding only another class,
   a former member returning from zero, or someone without shares. Register a first-time recipient
   under **Shareholders → Add shareholder → Add person without shares**. This saves their
   particulars without issuing shares or granting access. If a returning
   member's particulars were lawfully purged, the company supplies current ones against the same
   existing identity. The API keeps its existing new-recipient path.
3. In **Transfer documents**, give the separate dates the instrument was signed and lodged,
   the non-paid terms and the signed transfer instrument.
4. In **Company authority and review**, check the transfer summary, choose the approving director,
   give the authority reference and reason, and attach the authority document. **Prepare transfer**
   saves the proposal; it moves no shares. Back and Continue keep the draft fields and selected
   files without saving or uploading.
5. The **Share transfers** card lists the class's transfers newest company transfer date first, under
   **Needs a decision** (prepared and approved), **Transferred** and **Rejected**; the last two show
   five, with **Show all** for the rest. Each transfer is a compact row: the parties ("transferor to
   recipient") and the shares, then "Non-paid transfer" and the company transfer date. Selecting the
   row shows or hides its details and documents, and only an unfinished transfer shows its status and
   decisions. **Review and approve** opens a main-page preview of the parties, ownership
   effect, transfer instrument and company authority, with long terms, particulars and documents
   on demand. Cancel returns to the record and its opener. **Approve** records the company approval
   and ledger transfer together, requiring current approval and application authority. A current
   earlier approval is reused; an approved transfer awaiting its entry shows **Ready to complete**.
   Success moves the transfer under **Transferred**, without a separate Apply action. A failed
   transaction records no new approval or movement; retrying the same request cannot move the shares
   twice. Rejection also uses page review. **Transfer** sits beneath the card. The
   API keeps its separate decision steps.

The mobile app's Transfer shares has the same card, groups, rows, form, reviews and decisions at phone
width, for a register reader of the selected company. **Share class** is in Filters and stays locked
while a review is open, the preparation has its own page, and each transfer's documents go to the
phone's share sheet.

The transferor must hold enough shares, and the director cannot be either party
([named directors](README.md#named-directors)). Applying records one Transfer entry, with the
applier as recorder; the certificate falls due a calendar month after lodgement
([certificates](member-records.md#certificates)), and a holding reaching zero creates a
[former-member record](#former-members). The class's issued shares stay the same. Ledova refuses a
direct transfer while the class is marked non-transferable, rechecking the restriction before
approval and application. The company determines whether its constitution and shareholder
agreements permit the transfer; Ledova does not interpret those documents. Court-directed and paid
transfers are not built; a mistaken transfer is [deleted](#deleting-a-register-entry).

## The Register page

On the web and in the app, **Ledger** → **Share classes** and Dashboard's **Set up your ledger**
open the same overview for the selected company. A current register reader sees each class's name,
issued shares, code and current shareholder count or unopened status. Choosing an unfinished class
continues [setup](#bringing-in-existing-records) where the appointment permits it. A read-only
appointee or anyone viewing an opened class sees its
[details, rights and summary](#the-share-class-page). Administrators and preparers can add a class.

When at least one class can be deleted, choose **Select** beside Share classes. Each row now
selects or deselects a class. For multiple classes, **Select all** includes protected classes too.
**Review deletion** counts only removable selections and opens a
[confirmation](issuing-shares.md#share-classes) naming the classes to delete and explaining
which will be kept and why. **Cancel** in the confirmation keeps the selection. **Cancel**
beside Share classes clears it and restores the class links.

**Ledger → Activity** lists investor and non-paid issues, transfers, copied openings,
opening corrections and changes to shareholder details across the company. The newest
preparations appear first. Each row shows the company date and current stage. Open the row
to find the original record, documents and permitted actions. Choose **Filters → Share class**
to narrow the list. Changes to shareholder details apply to the whole company and appear
under **All classes**.

**Needs attention** appears above the Dashboard ownership overview only when your current
appointment has decisions to review. Select the count to open Activity filtered to those records.
Certificate deadlines and invitations stay in their own sections.
An authorised person still checks the original instruction and evidence in the task before
deciding. The count alone gives no assurance that a decision can proceed.

Activity uses [Issue](issuing-shares.md#ways-to-issue-shares) to record new shares and
[Transfer](#non-paid-transfers-between-members) to move existing ones. Choose a class when
asked. A class filter or a single share class selects it for you. Use **Corrections** to
review changes and [delete a mistaken entry](#deleting-a-register-entry).
On the web, Ledger and Shareholders share a page so switching views preserves unfinished forms
and recovery.

Corrections starts with a full-width Changes card, newest entries first. Each entry is a compact
row: its kind and short date ("Issue · 26 Oct 2026"), with a red Delete at the end of a row a current
preparer can delete, then its first two signed shareholder movements, with Show all for the rest. The date is
the company date for an issue or transfer (ledger effective date for other kinds), with the ledger
date beneath when it differs, and any correction or reversal is named beneath by kind and date. On
wide screens the rows align under Change, Date and Share movements. Rows don't expand. An older
issue or transfer with no company date says Date not recorded. Retained source imports
and particulars records stay listed with their details and permitted evidence downloads. Entries are
never edited. Current register readers can inspect the records; preparation, approval and
application controls still require their respective company appointments.
The former web History address opens Corrections with the same company and class. Certificates are
prepared in [Documents](member-records.md#preparing-a-certificate).

The same view holds the source opening records and particulars changes. Each record is a compact
summary, as on Issue shares; selecting it shows or hides its snapshot, documents and decision trail.
Only an unfinished record, a rejected opening record, or a particulars change that was not applied
shows its status beneath it, with any decisions. An opening record shows its kind and shares, then its
record date and member count; its shareholders sit behind **Show the shareholders**, open while it
awaits a decision. A particulars change shows the member, then what changed and its as-at date, five
at a time; its details show who changed the particulars and when, with the particulars before and
after; one a linked member made reads Changed by: The member, in their Ledova profile. Stages read
Prepared, Approved, Applied or Rejected (for an import, Reviewed and Confirmed; for a particulars
change from before the one-step edit that was never applied, Prepared, not applied or Approved, not
applied), and an import or such an earlier particulars change has an Evidence row
reading Provided by the company or, before the work became company-run, "Verified by Ledova staff".
A section that read successfully with nothing to show is left out. An unfinished request keeps its
class and exact request, and while one is held the company, task and class cannot be changed; its
sidebar link lets the person return from another view to resume the same request. A failed read
withholds the share classes and the shareholder list rather than implying holdings are zero.

The mobile app's Corrections has the same compact Changes rows with their **Delete**, Opening
records and Particulars changes at phone width, for a register reader of the selected company.
**Share class** is in Filters and stays locked while a review or an uncertain decision is open, an
opening record's review replaces the records, and documents go to the phone's share sheet. Opening records have Bring records or Correct copied
opening and the reviewing and confirming of copied openings, as on the web.

The Shareholders view lists Current shareholders: one row per shareholder across classes, with a
name search, a Share class filter and 10 rows per page, giving each class's shares and percentage
and flagging an identity that needs review. The search, the filter and the page stay in the address.
Details opens the shareholder's page. On narrow screens each shareholder is one row listing only the
classes they hold, and the row opens their page. Former shareholders follows, holding each class's
Former-member history 10 at a time, with Details for a former member the register names.
**Shareholders → Employee awards** opens the employee scheme. **Settings → Access** opens
[member access](member-records.md). While register work is unfinished,
Details is unavailable, so the work and its recovery stay on the page. The mobile app's Shareholders
shows the same list, filters, pages, former shareholders and **Add** for a register reader of
the selected company, keeping the search, class and page on the screen; each row opens the
shareholder's page.

**Employee awards** lists the company's [awards](issuing-shares.md#employee-awards-and-vesting)
across share classes. Filter by class to narrow the list or record an award. A single class
opens automatically. Open an award to see any related non-paid issues still in progress.

Issues are prepared in place under Issue shares, and each other preparation has its own page. Each
keeps an uploaded document if the response is interrupted.
Steps follow [how a company decision works](README.md#how-a-company-decision-works); someone whose
appointments allow none sees the history with a read-only note.

### A shareholder's page

Each shareholder has a page, reached from Details on Shareholders, and so does each award recipient,
reached from Recipient details on their award's page. It shows:

- Particulars: the name and, beneath it, the residential address the company has recorded, with
  **Change particulars** for an administrator or an appointment holding prepare, approve and apply,
  or, for a member linked to a Ledova account, "They keep their name and address up to date in their
  Ledova profile." instead;
- Holdings: a row per class with the shares held, and beneath it the % of class, holder type and
  date added, then any former holding with the shares held when it ended, its date, and whether they
  returned or the cessation was corrected;
- History: every register entry naming them across classes, newest first, with its kind and their
  change in shares, and beneath it its date and class;
- Employee awards, when they have any: one row per award with its class and the shares promised,
  and beneath it the agreement date and the shares vested and issued, opening the award's page, then
  a link to Employee share scheme;
- Documents: the shareholder's retained supporting files, with their category and share class;
  someone who can prepare the register can add more for a recorded holding;
- for an administrator, whether they can see their own records, with **Invite**
  when they cannot.

Details show only while the account, the classes and the holdings read are current; a refresh
withholds them rather than showing stale ownership. Particulars, history and awards also need a
current company register appointment and settled reads, as on Ledger. The app's shareholder page shows
the same sections and **Change particulars**, with award rows opening their pages and **Open Employee
share scheme**, **New change** and, on a transferable holding, **Transfer from this person**, and the same supporting
Documents across their classes.

### Choosing a person

Every register flow chooses its person the same way: register setup, investor and non-paid issues,
transfers, employee awards and member invitations. One searchable list holds the company's
members, named by their recorded particulars, and award recipients without shares, marked
as such. Typing part of a name or address narrows it, so a large register stays quick to search.
Each option shows the name above the address, with a short record reference only when two people
share both. Where a flow can add someone, **New person** is offered first and asks for a name and
residential address; it steps aside while a search finds someone.
Each flow keeps its own rule for who can be chosen:

- issues and awards: people whose particulars are retained;
- a transfer: a transferor holding shares in the class and any other recipient; on the web and in
  the app both must already be recorded by the company;
- register setup: everyone on the list;
- invitations: current and former members and award recipients.

On the web and in the app, choose **Add shareholder** from Shareholders or **New change**
beside a saved person under People without shares or under Holdings on a person's page. Select the **Source of shares**. The class filter
applies when starting from the list. If several classes qualify for the chosen action, choose
one. If the same single class applies throughout, its name and code appear once above the
choices. Otherwise each single-class action identifies its class. Add a class if none exist.
Use **Back** beside the heading to change the source or return to Shareholders. **Cancel**
closes a new change for an existing person.

**Record existing holdings** copies shares the company has already recorded. Select a saved person
or enter a new one, the date they joined the register and their share count. Saved people are
available even when setting up the first class. An existing class opens directly at
Shareholders, or resumes a saved review. **Add** updates the draft. Check the full list before
confirming.

For someone missed at opening, the same action checks whether the company can still
[correct the opening](#correcting-the-copied-opening). Earlier rows stay in the draft. Give a
reason for the correction before review. If the opening is protected, follow **Corrections**
to inspect the records.

**Issue new shares** increases the class total once recorded. A selected person stays chosen
for either an investor or a non-paid issue. For a grant against a vested award, open the award
and choose **Issue vested shares**.

**Transfer existing shares** moves shares between people and preserves the total. It requires
a transferable class with holdings. If there is only one person, save the recipient first and
choose Transfer again. **Transfer shares to this person** selects them as recipient.
**Transfer from this person** on a transferable holding selects them as transferor for that
class. This requires an identified holder with retained particulars.

**Add person without shares** saves a person's name and residential
address without a class, shares, an award, a login or an invitation. People without shares remain separate from
current shareholders and can be found with the same search. Recording a person does not add them
to the legal register; a later confirmed opening, share issue or transfer records their holding.
The company's current preparation or administration appointment is required. A retry retrieves
the original person registration instead of creating another identity. Names and addresses can
coincide between different people; the stored member ID distinguishes them.

A person without shares shows **Delete** to a current preparer when nothing on the register names
them: no recorded holding, cessation, award, grant, allotment, transfer or opening record. One
confirmation removes their particulars, registration and particulars changes, and any invitation or
access they have to their records; removing access needs a current administrator.

An award recipient without shares has a person record from their first award. Every flow uses
their member ID and current particulars, so an issue, a transfer or another award reaches the same
person, and the company corrects their particulars with an ordinary particulars change (a linked
recipient corrects them in their Profile).

### The Share class page

Each class opens directly from its row on Ledger, titled with the class's name, with a back arrow to
the previous page. Both clients focus on Class details, the company's optional
[Class rights](issuing-shares.md#class-rights) and their class-wide documents, then Summary. The
summary gives issued shares and current shareholders one line each, whether the ledger is not yet
opened, and whether the class is recorded as non-transferable. Shareholder attachments stay on each shareholder's page and
register downloads on Documents. Each recorded right sits beside its name (owner, 5 November 2026).
**Edit** stays in Class details; **Delete** sits below all cards, with the server's
reason when deletion is unavailable.

Next: [share classes and issuing shares](issuing-shares.md),
[member records and register outputs](member-records.md),
[register engineering](../engineering/records.md) and [legal positions](../legal/positions.md).
