# Share classes and issuing shares

[Business processes](README.md) · [Documentation](../README.md)

Companies record their existing share classes and new issues in Ledova. The
[product glossary](../product.md#terms-that-must-stay-distinct) distinguishes an award, a grant
and an allotment. The company arranges the investment outside Ledova.

Contents:

- [Share classes](#share-classes)
- [Ways to issue shares](#ways-to-issue-shares)
- [Non-paid grants](#non-paid-grants)
- [Employee awards and vesting](#employee-awards-and-vesting)
- [External investor allotments](#external-investor-allotments)
- [What these flows do not cover](#what-these-flows-do-not-cover)
- [Splits and consolidations](#splits-and-consolidations)

## Share classes

Choose **Ledger** → **Share classes** → **Add** to start
[register setup](register.md#bringing-in-existing-records). A current company administrator or
preparer can create, edit and delete classes. The server rechecks the appointment under the company
lock. Ownership and platform staff status alone give no authority.

The company supplies a name, a code and a broad type (Ordinary, Preference or Redeemable). Codes
are one to five ASCII letters, stored in uppercase and unique within the company. Shares are whole
units. Creating a class neither issues shares nor establishes legal ownership. The class has no
[stated authorised number](../decisions.md#existing-register-mirror-and-simple-setup), and its code and
type imply no [rights](#class-rights).

**Edit** changes the name, code or type only while there is no ownership activity or operational
dependency. A confirmed empty opening, saved rights and their documents allow edits. A balance
that returned to zero after ownership activity does not. Reject a pending setup review before
editing. An authorised preparer sees the reason when Edit is disabled. Readers without preparation
authority have no Edit action. Each change records the old and new details, representative,
appointment and time. The [company pack](member-records.md#the-company-pack) includes this history.
The original opening, decisions and hash stay unchanged.

**Delete** removes the whole class after one confirmation that names it and warns the action is
irreversible. This includes ownership, setup reviews and decisions, issues, transfers, awards and
vesting, corrections, details and rights revisions, shareholder-document links and outputs
([decision](../decisions.md#companies-may-delete-what-they-record)). People keep their recorded
names and addresses. After the database change commits, Ledova attempts to remove files used only
by the deleted records. Files still referenced elsewhere stay. The company can reuse the code.

When [deleting several classes](register.md#the-register-page), each class is a separate transaction.
A refusal or uncertain result stops the sequence. Earlier deletions stand and unsent classes are
untouched. [Deleting a company](companies.md#deleting-a-company) is separate.

### Class rights

Choose the class on Ledger. **Class rights** records the company's description of existing terms.
On the web and in the app, it is available in setup's **Class rights** step and on the completed
class page. Choose **Add**, or **Edit** once rights are recorded, to record:

- **Voting:** general or conditional voting, including a recorded weight on a poll.
- **Dividends:** participation or a preference, with its basis and conditions.
- **Capital on winding-up:** participation or a preference, including ranking and participation terms.
- **Transfers:** consent, first-offer or other restrictions and exceptions.
- **Conversion:** whether terms exist and their target, ratio and conditions.
- **Redemption:** whether terms exist and who can trigger them, when and on what basis.

Each group starts **Not recorded**, distinct from recording that a right does not exist. The six
choices share a compact layout, with relevant structured details beside each choice. One
**Additional terms** field holds conditions, exceptions and custom rights, identifying the relevant
right where useful, within 20,000 characters. Earlier group conditions appear there with their category labels when editing;
saving retains the combined text without rewriting earlier versions. Ledova supplies no assumed
rights from a class name or type. Record a known effective date separately from the actual recording
time; leave it blank when unknown.

The company supplies the rights from its governing documents. Choosing a class does not select
its rights, and the editor supplies no examples or legal templates. Leave rates, preference amounts,
ranking and other unknown details unrecorded.

The optional **Class rights** step sits between Share class and Shareholders on both clients.
**Save** records the rights separately from continuing setup or confirming holdings. For a new
class, it first creates or recovers the class. If saving the rights then fails, the class remains
and the original rights draft can be recovered. A preparer without administration authority can
continue with rights **Not recorded**. Editing class details or cancelling the opening leaves saved
rights intact. [Deleting the class](#share-classes) removes its rights history.

**Documents** uses actual supporting files; no upload is required. The file's name identifies the
document, with no category to choose. Each document is linked to the class and the rights
revision that retained it, without assigning it to a shareholder. These files stay separate from
[shareholder documents](register.md#shareholder-documents).

A current company register reader can read the latest record, earlier versions and their linked
files. A current personal company administrator can edit; ownership or platform staff status alone
grants no editing authority. **Cancel** leaves the saved record unchanged. **Save** records a new
revision with its structured terms, additional text, effective date, documents, administrator,
appointment and actual recording time. Removing a file
from the current description does not erase it from earlier versions. Earlier plain-text document
references remain readable in those versions and exports; new edits use actual attachments.

A stale editor must reload before saving; an interrupted save recovers its original request rather
than recording it twice. The company pack includes the revisions and their retained evidence.
The company's governing documents and valid company decisions determine its rights. These fields
describe those terms; saving does not draft, establish or vary them, verify documents or change
holdings, approvals, charts or calculations. Holder-specific agreements and employee-award
conditions stay with their own records. Current rights display and exports are descriptive; a
calculation or execution workflow needs its own reviewed rules. Member disclosure remains outside
this increment.

## Ways to issue shares

| Path                                                       | Recipient                | Money                                              |
| ---------------------------------------------------------- | ------------------------ | -------------------------------------------------- |
| [Non-paid grant](#non-paid-grants)                         | A new or existing member | None                                               |
| [Employee award, then grant](#employee-awards-and-vesting) | The award's recipient    | None; vesting is recorded first                    |
| [External allotment](#external-investor-allotments)        | A new or existing member | Fully paid in AUD, receipt recorded by the company |

Every issue needs the class's register to be opened first, and each is a register entry.

On the web and in the app, start from [Shareholders](register.md#choosing-a-person) or
**Ledger → Activity → Issue**.
Choose the class to read its issues in the **Share issues** card, with **Prepare** beneath it.
Investor and non-paid issues are listed together in groups, newest company issue date first
and undated issues last: **Needs a decision** holds each prepared or approved issue with its stage
and next action, then **Issued** and **Rejected** show five issues each, with **Show all** for the
rest. Each issue is a compact row: the recipient and shares, then the kind and company issue date,
with the AUD amount for an investor issue. Selecting the row shows or hides its details and
documents. **Prepare** asks **Was money received for these shares?**

- Choose **Investor issue** for an external AUD payment.
- Choose **Non-paid issue** for a grant. To issue vested shares, start from the award.

Preparation replaces the record list with the chosen form. Switching issue types keeps each
draft for the same selected person. Choosing another person clears both drafts and their
documents and returns to the first step. A prepared issue belongs to **Needs a decision**
until resolved. A [grant](#non-paid-grants) can open directly for review. The card hides
empty groups and shows loading or read errors for either kind of issue.

The mobile app's Issue shares has the same card, groups, rows, forms, reviews and decisions at phone
width, for a register reader of the selected company. **Share class** is in Filters and stays locked while a
preparation or review is open, and each issue's documents go to the phone's share sheet. A class
whose register is not yet opened needs register setup first.

### What each record changes

| Record                                            | Effect on issued shares and holdings                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Copying existing records (the opening)            | Sets the opening balance; it is never an issue                                                                                                                |
| Employee award and vesting                        | None: an award is a promised entitlement and vesting a company record                                                                                         |
| Investor agreement and receipt                    | None on their own; completing the approved allotment makes the issue                                                                                          |
| Any issue: grant, award-linked grant or allotment | Increases the issued shares and the recipient's holding once                                                                                                  |
| Transfer                                          | Moves shares between members; the class's issued shares stay the same ([transfers](register.md#non-paid-transfers-between-members))                           |
| Compensating correction (historical)              | Exactly reverses every change of one earlier entry; none is made or deleted any more |
| Copied opening correction                         | Records the exact difference when the company corrects the copied opening's records |

Investor and employee issues use the same register: one member, one set of holdings and one history
serve both.

### Rules every issue follows

Each path is a [company decision](README.md#how-a-company-decision-works); in addition:

- Every grant and allotment names an approving director
  ([named directors](README.md#named-directors)).
- Grants and external allotments require an explicit company issue date, kept separately from
  agreement, terms, vesting and receipt dates. It enters the exact review and resulting entry;
  Ledova's recording and approval timestamps stay actual. The date must be no later than today (UTC)
  and no earlier than the applicable opening or latest effective event
  ([register dates](register.md#register-entries)). An earlier event means deleting the later
  entries and recording them again, or correcting the copied opening when it comes before the
  opening; the normal issue path doesn't replay history.
- Quantities are whole. No authorised number limits an issue.
- A payment or receipt never authorises an issue, and non-paid terms never create an amount paid.
- Proposals, their documents and history are read only within current company register authority.
- The company remains responsible for its
  [ASIC notifications](https://www.asic.gov.au/for-business-and-companies/companies/company-share-and-shareholder-rules-and-changes/company-share-issues)
  and for executing and delivering [certificates](member-records.md#certificates).

## Non-paid grants

A non-paid grant records a company-authorised issue as an Issue entry, with no application or
payment.

1. On the web or in the app, open **Ledger → Activity → Issue**, choose the class if asked, then Prepare and
   Non-paid issue; or choose Issue vested shares on an award in Employee share scheme.
2. In **Person and shares**, check [who receives the shares](register.md#choosing-a-person),
   or choose New person and give their name and residential address. Enter the quantity and
   company issue date. An award fixes the recipient and limits the quantity to available vested shares.
3. In **Terms and acceptance**, give the separate terms date, terms and document, or check the
   retained award agreement. Select recipient acceptance and attach evidence only if the terms require it.
4. In **Authority and review**, check the person, class, quantity, dates and documents. Enter
   the approving director, authority reference and reason. Upload the authority document and
   prepare the grant. Back and Continue keep the draft and files. Preparation issues no shares.
5. If you can both approve and issue, the saved grant opens for review. Otherwise it appears
   on the list for an authorised approver to choose **Review and approve**. Check the proposed
   shares, ownership impact, terms, company authority and supporting documents.
   For an award-linked issue it also shows the award's promised, vested, issued and available shares.
   Cancel returns without changing the record.
6. With authority to approve and apply, choose **Approve and issue** to record the approval and
   the shares together. A failed check leaves neither a new approval nor a new holding. With approval
   authority alone, choose **Approve**. The shares remain unissued until someone with application
   authority chooses **Record issue** on the approved grant and confirms its review. This also works
   for an earlier approval that is still current.

Applying checks the authority, evidence, identity, director and register again (a lapsed approval
needs a new one), and records one Issue entry with, for a new member, the member and
their particulars. The member can then be invited to read their own holding
([member access](member-records.md#member-access)). The Issue shares list shows the recipient,
quantity, stage and next action, with particulars, documents and decision history in the details.

## Employee awards and vesting

An employee award records a promised entitlement: the agreement, recipient, class, whole quantity
and vesting schedule. The company records each vesting event itself; the schedule is kept as text,
and a date passing creates no vesting, approval, issue or holding. Shares reach the register only
through a separate approved grant that references the award.

The company and employee see the original promise and a chart that keeps it as the total, including
ended rights, split into unvested, vested-but-unissued, issued and ended shares. Behind them:

| Quantity                  | Meaning                                                                        |
| ------------------------- | ------------------------------------------------------------------------------ |
| Promised                  | Original whole quantity in the award agreement; never rewritten                |
| Company-recorded vested   | Original vesting events less recorded reversals                                |
| Issued through grants     | All shares actually issued by applied linked grants, including later transfers |
| Vested and not yet issued | Net vested less permanently issued and ended vested rights                     |
| Ended unvested / vested   | Explicit company-recorded reductions of each unissued pool                     |
| Unvested remaining        | Promise less net vesting and ended unvested rights                             |
| Remaining unissued        | Promise less issued shares and both ended pools                                |

On the web and in the app, **Shareholders → Employee awards** shows awards across the selected
company. In the combined list, each row includes its class code. Choose **Filters → Share class**
to narrow the list or return to **All share classes**. A single class opens automatically.
Each row links to its award in the correct class.

The list shows the recipient, promised shares, agreement date and quantities vested and issued.
Wide screens give Promised, Vested and Issued their own columns. The award page has
a back arrow to the previous page and **Recipient details** below the cards. Its **Entitlement** card holds the
chart and the award's actions, followed by **Agreement** (its date and download, with the terms and
vesting schedule one step away), **Vesting history** (the latest five events, with Show all), and
**Entitlement changes** and **Non-paid issues from this award**, each shown only when it has records.
Choose one share class to see **Record award** below its card. The class stays fixed
while the form is open. Cancel or a successful save returns to the records. Preparation groups
recipient and promised shares above Agreement and Vesting, side by side
on wide screens and stacked on smaller ones. Preparation, vesting and entitlement-change forms keep Cancel beside their recording
action in the bottom-right footer. The view reads on entry and after your changes, without background
refreshes. Failed reads retain Try again, and an interrupted submission keeps its original retry.
The mobile app's **Shareholders → Employee awards** has the same rows, award pages and forms at phone
width, for a register reader of the selected company, with **Issue vested shares** and each non-paid
issue opening its record on Issue shares, and shares each retained document through the phone's share
sheet.

1. Choose Shareholders → Employee awards in the sidebar, select the share class, then Record award. Choose the recipient
   ([choosing a person](register.md#choosing-a-person)) and give the promised shares, the agreement date and terms, the recorded vesting
   schedule and the agreement document. An award creates no entry, holding, issued share or
   certificate entitlement. A new recipient gets a person record, a member ID with their name and
   residential address, which later awards, issues and transfers use. They are not on the register
   of members, or on Shareholders, until shares are issued. Each award shows the recipient's current
   name, and Recipient details opens their page with their address.
2. Choose Record vesting on the award's page for a company-confirmed event with its shares, date and
   evidence. The quantity is for that event, not a cumulative vested total. Dates are no later than today (UTC), an event cannot predate the agreement, and total
   vesting cannot exceed the remaining unvested entitlement.
3. When vested shares are available, choose Issue vested shares. Ledger opens Issue shares with
   Non-paid issue chosen. The grant form shows the recipient and available quantity, and is bound to
   the award's class, recipient and retained agreement. Upload the authority document, name the
   approving director and add any required acceptance. Follow the [grant review](#non-paid-grants)
   to issue the shares. The award's page lists its non-paid issues still in progress, each
   with its stage and a link to its record on Ledger. Once issued, the shares count in the
   chart and the record stays on Issue shares.
4. To reduce or end an entitlement, choose End unissued rights. Enter exactly how many unvested and/or
   vested-but-unissued rights the company ends, its event date, reason and evidence. Zero is allowed
   for either pool, but the total must be positive. Ledova applies no automatic leaver policy.
5. To correct an erroneous vesting, choose Correct beside the original event. Record a
   positive reversal quantity, company date, reason and evidence. Cumulative reversals cannot exceed
   that event or remove rights already issued or ended as vested. Additional vesting uses Record
   vesting. Original entries remain visible. Correct shows only while an event can be corrected:
   vested shares must await issue and the event must not already be fully reversed.

The linked issue reuses the exact fingerprinted agreement already retained for the award; no
agreement upload is needed. Current company authority and the private file are checked again, and
the grant keeps its own retained copy. Ordinary grants still require a terms document. Interrupted
preparations recover their original agreement reference and fingerprint, including earlier grants
that uploaded a separate matching copy.

Applying rechecks the authority, evidence, vested quantity still available, particulars and register,
then records the Issue once. Pending or approved grants reserve no vested shares. A later transfer returns no shares to the award, but deleting the
issue makes its vested shares available to grant again.
Later grants use the recipient's existing member record, including a former-member record.

New vesting, endings, reversals and newly applied linked issues cannot precede the latest accepted
company award fact or known linked-issue date, or be dated in the future. Earlier pending issues
must be rejected and prepared again; Ledova does not move their dates. An entitlement change makes
an earlier approval stale. Current availability and vesting eligible by the issue date are checked
again on application. Endings and reversals never restore issued allocation, alter the original
promise or change issued ownership.

Recording awards, vesting, endings and reversals is a [one-step action](README.md#how-a-company-decision-works); issuing
follows the grant's rules. Award facts, award-linked grant records and their documents are
read only through a current appointment holding administration or a register capability, and are
kept unchanged with their original actor, appointment and time. Employees read their own records
through [member access](member-records.md#member-access). Not built: restrictions or forfeiture on
issued shares, exercise prices, employee purchases, payment receipts and tax calculation.

## External investor allotments

A company records an investment it arranged outside Ledova and the fully paid allotment it approves.
No application or payment through Ledova is involved.

1. On the web or in the app, open **Ledger → Activity → Issue**, choose the class if asked, then Prepare and
   Investor issue.
2. Person and shares: choose who receives the shares, or New person with their particulars
   ([choosing a person](register.md#choosing-a-person)), then give the shares
   and the full consideration in AUD.
3. Agreement and company receipt: give the external agreement reference, date, terms and document,
   and separately the amount received, the date and the receipt evidence.
4. Company authority and review: check the recipient, class, quantity and AUD total, then give the
   company issue date, approving director, authority reference, reason and authority document.
   Choose Prepare allotment.
5. On the prepared record, choose Review and approve. The web and the app open Review share issue in
   place of the list. Check the recipient, class, agreed shares, AUD total and derived price per share, then
   each shareholder's shares and class percentage before and after the proposed issue. Agreement
   and receipt sit beside company authority, with long terms, documents and audit references on
   demand. Cancel returns to the record. The green Approve action confirms that exact preview and
   records both the company approval and the share issue together, without another popup or a
   separate Record issue action. It requires current approval and application authority; opening
   the review changes nothing. An older approval without an issue shows Ready to complete; the
   completed record shows Approved and the recorded shares. Rejection also uses a focused page
   review.

The form shows one step at a time, on the web with the same step indicator and fields as Ledger
setup, and in the app with the same steps.
Back preserves entries and selected files; Continue validates that step without uploading or saving.
Preparation saves the proposal without approving or issuing shares. The final Approve is one
idempotent transaction: if any authority, evidence, identity or ownership check fails, neither a
new approval nor an issue is recorded. Retrying the same command returns its original outcome
without issuing twice. An earlier current approval is retained and reused; its history is not
rewritten.

On the web and in the app, this forecast comes from one current class snapshot in the decision
preview.
The recipient is visible first, with other shareholders available on demand for a longer list.
Price is rounded half-up to four decimal places and percentages to two; the agreed total and whole
share quantity stay exact. Percentages count shares in this class, not voting or economic rights,
and Ledova chooses no valuation. A displayed forecast and rejection issue no shares; the completed
record shows its recorded outcome rather than forecasting a second issue. Missing or inconsistent
ownership data blocks completion, while retained records, rejection and recovery of the original
command remain available.

The amount received must equal the consideration, because only fully paid allotments are supported.
The receipt does not authorise issuance. The completed allotment records one Issue; the agreement,
receipt, approval and resulting ownership stay separate retained records, shown under Details and
documents on the web and in the app. Combining the confirmation neither collects nor settles money.
Rejecting an allotment keeps its agreement and receipt and performs no refund. A receipt is shown as
attested by the company, not verified by Ledova. The register's amount paid then includes the
consideration ([amount paid](register.md#amount-paid-and-date-entered)).

Lists, details and the three documents need a current appointment that can read the company's
register; owners and
platform staff have no automatic access to these financial records. Accepted members read their own
resulting holdings and history, while the documents stay with the company. Not built: partly paid
allotments, calls, outstanding amounts, collection, payment providers and refunds
([roadmap](../roadmap.md#deferred)).

## What these flows do not cover

The company and its advisers decide valuation, class rights, offers, consents, employee terms,
approvals, event dates and filings. Ledova records the facts supplied and the exact effects authorised;
it does not replace the company's legal register or determine legal rights
([company responsibilities](README.md#what-ledova-does-and-what-stays-with-the-company)).

### Class names, rights and equity arrangements

[ASIC's share-class guidance](https://www.asic.gov.au/for-business-and-companies/companies/company-share-and-shareholder-rules-and-changes/company-share-issues)
allows company-defined names and lists combined rights, such as redeemable preference shares.
The company's name/code identifies a class or series; its constitution and issue terms determine
its rights. Ledova's three type labels do not describe or enforce voting, dividend, payout,
redemption or conversion terms. Employee and founder describe a relationship, not automatic rights.

Keep the instrument (share, option or other entitlement), class/series, rights, issued status and
holder structure distinct.
An option or [SAFE](https://business.gov.au/grants-and-programs/venture-capital/safe-notes) is not
an issued share class. An employee scheme can contain already-issued restricted shares or rights
to future shares; vesting alone does not tell which
([Moneysmart](https://moneysmart.gov.au/shares/employee-share-schemes)). Ledova's awards support the
latter promise-and-separate-issue workflow only.

Capability map under [#1215](https://github.com/Ledova/ledova/issues/1215), refined under
[#1165](https://github.com/Ledova/ledova/issues/1165) on 22 October 2026
(the original dated source audit is retained on the issue):

| Arrangement                                                                                        | What Ledova records now                                                                                 | Limit                                                                                                                            |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Ordinary or custom-named classes/series                                                            | Name, code, broad type, holdings and history                                                            | A label does not establish rights; code length and uniqueness rules still apply                                                  |
| Different voting, preference, redemption or conversion terms                                       | Structured Class rights, additional terms, a known effective date and class-linked supporting documents | Descriptive records only; no weighted voting, preference waterfall, conversion or redemption workflow                            |
| Partly-paid existing shares                                                                        | Paid/unpaid and beneficial-status facts in copied opening allotments                                    | New external allotments are fully paid in AUD; no calls on unpaid capital                                                        |
| Employee promises                                                                                  | Agreement, company-recorded vesting, unissued-right endings/reversals and a separate approved issue     | No options/exercise, employee purchases, RSU settlement engine or upfront-issued restricted-share lifecycle                      |
| Convertible notes, SAFEs and other future-equity instruments                                       | No dedicated workflow                                                                                   | Do not count them as issued holdings or disguise them as a class                                                                 |
| Buy-backs, cancellations, capital reductions, class conversions/rights variations and transmission | No current workflow                                                                                     | A cessation entry kind or ending an award is not a delivered share-cancellation process; splits/consolidations are also deferred |
| Corporate, joint and trustee holdings                                                              | One recorded name/address and beneficial status; account access is separately invited                   | No explicit entity, joint-holder or trustee representation model                                                                 |

The audited implementation is in [class fields](../../backend/tokens/models/share_token.py),
[opening facts](../../backend/tokens/services/register_imports.py),
[external allotments](../../backend/tokens/services/register_allotments.py) and
[award records](../../backend/tokens/models/register_award.py).

Ownership donuts and **% of class** mean a fraction of that class's issued share count, not voting
power, value or payout entitlement. For a fictional company with 100 A shares carrying ten votes
each and 900 ORD shares carrying one, A has 10% of the shares across the two classes but 52.63% of
the votes on that assumed poll. Within A's own donut, its sole holder has 100% of A. Neither figure
establishes value. Another 100 promised shares are outside issued holdings; a fully diluted figure
would need explicit exercise, settlement and conversion assumptions.

Corporate, joint and trustee holders remain a separate scope, distinguishing the legal holder,
beneficial ownership and invited account
([ASIC on shareholders](https://www.asic.gov.au/for-business-and-companies/companies/company-building-blocks/company-shares-and-shareholders)).
The [earlier lifecycle work](https://github.com/Ledova/ledova/issues/1060) is complete. The descriptive
class-rights record adds no advanced governance, trading, filings or unsupported instrument workflow.

## Splits and consolidations

Not built. A split multiplies every holding in a class by one ratio; a consolidation divides them.
Neither moves value between members or changes anyone's proportion, but both change the issued
shares. The design lives in
[#649](https://github.com/Ledova/ledova/issues/649), any implementation belongs to a later issue,
and the 9 October scope excludes it ([decision](../decisions.md#essential-registry-and-development-workflow-priority)). A later
implementation would be prepared and approved by company appointees.

Shares are whole units, with no fraction to round into and no cash rail to pay one out, so a
remainder cannot be recorded, and no [register entry](register.md#register-entries) can cancel part
of a holding on a register in use. A split could be carried out only as one issue per holder, and a
consolidation not at all.

Next: [register of members](register.md), [member records and register outputs](member-records.md),
and [investors and members](participants.md).
