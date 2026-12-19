# Business processes

[Documentation](../README.md) · [Product and terminology](../product.md)

Use the [lifecycle map](#lifecycle-map) to find each company process and the staff procedures
that require written instructions. The [engineering overview](../engineering/README.md) describes
how Ledova enforces the rules.

## What Ledova does and what stays with the company

The company's appointees manage its register without routine staff approval.
[Ledova mirrors the ownership records the company supplies](../product.md#purpose).

- The company keeps its legal register of members, historical records, lawful register access
  arrangements and filings where they already belong. Ledova does not label the mirror a statutory
  register, and neither a copied snapshot nor the stored register on its own establishes legal
  ownership or membership.
- Opening the mirror records shares that already exist. It is never a fresh issue or a payment.
- The company supplies its details, evidence and member particulars. Linked members maintain
  [their own name and address](member-records.md#particulars-from-profile). Ledova staff do not
  verify these records, source references or company-stated ASIC totals.
- The company is responsible for its records and decisions, its legal and regulatory obligations
  including its ASIC filings, who may hold its shares and the identity checks it needs, as the
  Terms a representative accepts at signup say. Ledova checks neither a company's identifiers
  and name against a business register nor a representative's mandate.
- Ledova changes a company's administrators only through its existing administrators or at the
  direction of a court or regulator, and no staff tool appoints one. Recovering your own account is
  a separate matter.
- Ledova adds no fraud or impersonation checks of its own unless a legal duty on Ledova requires
  one; such a duty is raised with the owner rather than built
  ([representative verification decision](../decisions.md#company-representative-verification)).

The company handles payments outside Ledova, executes certificates and lodges its own filings.
See the [current scope](../product.md#current-capability-boundaries)
and [deferred work](../roadmap.md#deferred).

## Who does what

One person can hold several [roles](../product.md#roles-and-deployment). Each company appointment
and member link applies to that company alone.

| Who | What they do today |
| --- | --- |
| Company administrators and appointees | Within their appointments, manage the team, run the register, record awards and allotments, invite members and prepare outputs. |
| The registering account (company owner) | Can open [Representative authority](companies.md#representative-authority-requests) and may qualify for the [draft setup exception](companies.md#the-draft-setup-exception). Register access requires an appointment. |
| Members | After accepting an invitation, read [their records](member-records.md#what-a-member-can-read) and maintain their name and address in Profile. Ask the company directly for certificates. |
| Investors | Have an [investing account](participants.md#investor-signup). A separate member link or appointment determines access to a company's records. |
| Platform staff | Run the service, support users and recover technical failures. Staff permissions confer no company authority. |
| Automation | Sends email, delivers notifications and purges records past their retention clocks. [Push delivery](../operations/configuration.md#push-notifications) is off by default. |

Platform staff still perform these tasks, each described where linked:

- work the due list, and prepare notice figures and broader restricted company packs on written
  instruction ([due list](member-records.md#the-due-list); [company pack](member-records.md#the-company-pack));
- issue a compliance warning, suspend, delist or reinstate a company
  ([staff company controls](companies.md#staff-company-controls));
- recover private files and notifications, and verify stored registers
  ([recovery](../operations/recovery.md)).

### Company capabilities

A company appointment names one person and one company and records two separate sets of
capabilities: those the person holds personally, and those they may delegate onward when inviting
others. It may have an expiry and can be revoked. An appointment counts only while the person's
account is active with a verified email and the appointment has neither expired nor been revoked
([appointments](companies.md#what-an-appointment-records)).

| Capability (app label)                                   | What it permits today                                                                                                                                                                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Manage company information and team | Edit company information, manage the team and member access, record class rights and produce the core company pack. Includes all four register capabilities. |
| Prepare register changes (includes reading the register) | Upload company evidence and prepare register changes, issues and other company commands.                                                                                                                                                         |
| Approve register changes (includes reading the register) | Approve or reject a prepared change.                                                                                                                                                                                                             |
| Apply authorised changes (includes reading the register) | Apply an approved change so that its effect is recorded.                                                                                                                                                                                         |
| Company finance (record only)                            | Recorded and delegable. No payment access or register authority.                                                                                                                                                                                       |
| Read company register                                    | Read the register, its history, proposals, decisions and evidence copies, and prepare inspection copies and unsigned certificates.                                                                                                               |

Anyone holding prepare, approve or apply reads the full register, including residential addresses
in inspection copies and retained evidence copies, because they work from member details; the
invitation labels say so
([owner's authority rules](../decisions.md#company-run-register-authority-and-evidence)).

## How a company decision works

Most company changes to the register or a share class follow the same pattern. The rules come from
the [owner's authority rules](../decisions.md#company-run-register-authority-and-evidence), and the
[engineering overview](../engineering/README.md#company-authority-boundaries) explains how they are
enforced.

1. Prepare. A person with prepare (or administration) uploads the company's evidence and prepares
   the exact change: the class, member, quantity, dates and terms. Preparing changes nothing.
2. Approve or reject. A person with approve (or administration) reads a preview of the exact
   change and what it still lacks, and approves it or rejects it. The preview shows the people,
   terms, documents and dates, each affected holding and the issued shares before and
   after. A rejection needs a written reason of at most 1,000
   characters; an approval takes none. Approval alone changes nothing.
3. Apply. A person with apply (or administration) applies the approved change. Only this step
   records the effect, and it records the effect, the decision and any change to holdings together.

One person may take every step; Ledova adds no compulsory second approver or approver-conflict
rule, and company policy decides whether a separate approver is needed. Application needs an
approval whose approver still holds a current appointment; otherwise someone approves again.
Rejection stays available until the change is applied or rejected.

Investor-allotment and non-paid transfer reviews on the web and in the app combine approval and
application in one **Approve** action, requiring both capabilities (or administration) and recording
the approval and ledger effect atomically ([external allotments](issuing-shares.md#external-investor-allotments),
[transfers](register.md#non-paid-transfers-between-members)). They retain any existing current
approval and create at most one entry. [Opening a register](register.md#bringing-in-existing-records)
also offers combined confirmation to someone with both capabilities. For a [non-paid grant](issuing-shares.md#non-paid-grants),
**Approve and issue** combines the two steps for someone with both capabilities. An approver without
application authority can approve separately. Someone with application authority can then record the issue.

Each step confirms an exact preview. If anything the step depends on changes before you confirm,
such as the proposal, your appointment or the register, the step is refused and you review it
again. Every step rechecks your appointment at the moment it is recorded, so a revocation that
lands first refuses the step and records nothing.

Some changes need only one company action.

- A current preparer or administrator can create, edit and delete
  [share classes](issuing-shares.md#share-classes) and record
  [employee awards and vesting events](issuing-shares.md#employee-awards-and-vesting).
- An administrator can save [class rights](issuing-shares.md#class-rights),
  invite members and revoke [member access](member-records.md#member-access).
- To [change an unlinked member's name or address](register.md#changing-a-members-particulars),
  the person needs administration or one appointment holding prepare, approve and apply.

### Named directors

Issues (grants and allotments) and company-recorded transfers rest on documentary authority: the
company names the approving director and uploads the director resolution. A company appointment
supplies the capability to record the decision; it does not make the appointee that director. The
director need not have a Ledova account, so the company can record an external board resolution
without every director signing up, and no two-person rule is added. The named director cannot be the
recipient of an issue or a party to a transfer; names are compared ignoring letter case and extra
spaces. An owner account is not proof of director authority.

### Company-provided evidence

An upload is checked like every other upload and kept privately with its fingerprint, and the
proposal keeps its own copy, so a later change to the upload cannot change what was decided; if a
retained copy no longer matches its record, the proposal cannot be decided and a new one is needed.
Preparation accepts only the preparer's own upload for that company. Ledova staff verify none of
it ([what stays with the company](#what-ledova-does-and-what-stays-with-the-company)).

### Nothing is overwritten

Decisions, withdrawals and revocations are kept with the actual person, appointment and time.
Register entries cannot be edited. A mistaken issue or transfer is deleted by a current preparer
after one confirmation, and the later entries are linked again; retained compensating corrections and
copied opening corrections cannot be deleted
([deleting a register entry](register.md#deleting-a-register-entry);
[how entries are protected](../engineering/records.md#entries-and-the-hash-chain)). A proposal
still awaiting a decision can be rejected, or deleted with its decisions by a current preparer or
administrator after one confirmation
([decision](../decisions.md#companies-may-delete-what-they-record)). An applied proposal stays
with the register entry it made, and goes when that entry is deleted.

### When the outcome is uncertain

If the reply to a confirmed step is lost, for example because the connection drops, the page keeps
your original request. Do not prepare the same change again: restore your access, refresh, and
recover the original request. Recovery first looks up what the server recorded and never applies a
step twice. It works while you can still read the register, even if your preparation or approval
authority has since ended; a fresh decision still needs current authority. Recovery lasts while the
page stays open; leaving the page discards the unsent form
([recovering a submitted company request](../engineering/frontend.md#recovering-a-submitted-company-request)).

## The app at a glance

On the web and in the mobile app, **Dashboard** opens a single company directly. With several,
use **Switch company** to search and select one. A company appears once even if you both manage it
and own shares in it. The selection follows you across pages. Current appointments and member
links determine what you can see and do.

Before the first register opens, a company administrator sees **Getting started**. **Set up your
ledger** changes to **Continue setup** once a class exists. Both open the same [Share classes](register.md#the-register-page) page as the Ledger menu.
Other register readers see a note. Creating a class alone does not complete setup.

Once a register opens, company readers see issued shares, distinct current shareholders and class
counts. Select a class in the list to see its holders, shares and percentages. The web Dashboard
also offers an ownership ring when totals are complete and positive. An unopened class makes totals
incomplete. Failed or inconsistent reads withhold figures and charts.
Members see [their own records](member-records.md#what-a-member-can-read). A company can also
share aggregate ownership without disclosing other shareholders' identities.

- **Ledger** covers [share classes and setup](register.md#bringing-in-existing-records),
  [issues](issuing-shares.md#ways-to-issue-shares),
  [transfers](register.md#non-paid-transfers-between-members) and
  [corrections](register.md#changing-the-register-after-the-opening).
- **Shareholders** covers [people](register.md#a-shareholders-page) and
  [employee awards](issuing-shares.md#employee-awards-and-vesting).
- **Documents** covers [Certificates and Reports](member-records.md#outputs-at-a-glance).
  Reports groups inspection copies and company packs.
- **Settings** holds [Profile and Account](participants.md#profile-and-settings), Access and
  Data and privacy. Access groups [member access](member-records.md#member-access)
  and [Team](companies.md#team-invitations-and-appointments) where permitted.

See [navigation](../engineering/frontend-ux.md#navigation), [web routes](../engineering/frontend.md#pages)
and [mobile navigation](../engineering/mobile.md#navigation) for page access, direct links and
how the clients protect unfinished work when switching companies.

## Lifecycle map

Follow a company and its participants through Ledova:

1. [Company setup and authority](companies.md): signup, the representative's
   declaration, the team, company information and company status.
2. [Investors and members](participants.md): accounts and the profile.
3. [Register of members](register.md): opening the mirror from company records, deleting a mistaken
   entry, particulars, transfers and former members.
4. [Issuing shares](issuing-shares.md): share classes, employee awards and vesting,
   grants and externally arranged allotments.
5. [Member access and register outputs](member-records.md): member invitations,
   own records, inspection copies, certificates, notice figures and the company pack.

Next: [company setup](companies.md) ·
[engineering overview](../engineering/README.md) ·
[operations](../operations/README.md) · [decisions](../decisions.md)
