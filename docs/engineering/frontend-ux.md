# Frontend UX standards

[Engineering](README.md) · [Documentation](../README.md)

Use these conventions for signed-in web and mobile screens. See the
[web route map](frontend.md#pages) for page ownership, [mobile](mobile.md) for native
details and [business processes](../business/README.md) for permissions and procedures.

- [Page conventions](#signed-in-page-conventions), [ownership](#ownership) and [navigation](#navigation)
- [Actions](#actions), [feedback](#feedback) and [copy](#copy)
- Choosing [people](#choosing-a-person), [companies](#choosing-a-company),
  [fixed answers](#choosing-from-a-short-fixed-list) and [bounded options](#choosing-from-a-bounded-list)
- [Lists and paging](#lists-search-filters-and-paging) and [read states](#loading-empty-and-error-states)
- [Forms](#forms), [validation](#validation) and [formatting](#dates-numbers-and-identifiers)

## Signed-in page conventions

Use `Page` in `dashboard/src/components/Page.tsx` and `mobile/src/components/Page.tsx`.
Keep one title, view controls and an optional muted sentence that adds information.
Use the page gap between title and sections. Use `Page narrow` for simple tasks and most
record details. Profile, Dashboard, shareholder records, collections, stepped preparations,
invitation reviews and wide tables take the workspace width. Keep that frame when a collection
opens an inline task, review or result. On phones a tap acts even with the keyboard open.

### Cards and rows

Use the blocks in `dashboard/src/components/Ledger.tsx` and `mobile/src/components/Ledger.tsx`.

- `Section` is one raised card with a hairline border and a Newsreader heading. Web uses
  `rounded-2xl` in the frame and `rounded-xl` outside it. Use a small heading or rule for
  groups inside. Keep paragraphs and the lede at `max-w-prose`. Reserve headings for the title
  and supporting context. Put page actions below the last relevant card, including long lists.
- `Rows` holds labelled `Row` values (`Fact` on mobile). Use tabular figures. Stack labels
  over values below `sm` unless `inline` keeps a right-aligned, wrapping value beside its
  label. Use inline facts for authority requests, class summaries and setup review figures.
- `LinkRow` makes the whole row interactive. Use a link for navigation and a button for an
  inline task or action needing navigation state. Name the record or destination, show the
  main figure at right and secondary facts below. Disable blocked rows during held work.
  Use underlined links in prose or for external resources.
- `Status` pairs a small decorative mark with words. Name the subject when the column
  heading disappears. Keep one tone map per status family. Record actions sit at
  the right edge, below the facts on phones unless the action fits their first line.
  Let long filenames wrap across the row above Download and Delete. Keep inline errors
  above the form footer so they stay visible after Save.
- `MoreToggle` uses `aria-expanded`. `ShowMore` keeps optional content mounted while hidden.
  Keep key facts, status, next action and relevant privacy, authority and recovery guidance
  visible. Put long terms, history and optional documents behind disclosure controls.
- Anchor compact secondary panels such as notifications and filters without shifting content.
  Use Headless UI `Popover` on web and `AnchoredPanel` on mobile. Pages own the fields and state.
- Mobile `SwitchRow` applies a setting immediately. Disable during save, retain the saved value
  on refusal and show the error in the card. Use a checkbox for a choice saved with a form.

Use plain fields with a hairline border on the card surface, numbered steps and coloured text for
warnings and errors. Avoid nested cards and tinted boxes. Sign-in and signup keep tinted fields
and boxed outcomes. Use monospace for technical addresses and hashes.

### Editing and review

Replace the read view in its card with one editor. Focus its first field, keep Cancel and Save
at bottom right and return focus to Edit if still available. Keep the draft and file selection
through same-scope checks. Never let a presentation change reset
[unresolved work](frontend.md#recovering-a-submitted-company-request).

Open substantial reviews on the page in place of the collection and creation action. Focus the
heading and return focus to the opener on cancel. Show the class, exact target, proposed effect,
supporting facts and unmet requirements. Put evidence beside authority on wide screens and
stack it in reading order on phones. Keep Cancel and confirmation together without a second
dialog. Name the opener **Review and approve**. The confirmation must describe the
[actual decision](../business/README.md#how-a-company-decision-works). Distinguish approval
alone from approval with issue. Recheck the exact preview and permissions. A withdrawn step
stays visible with its confirmation disabled.

Use `Modal` on web and `CustomModal` on mobile for brief confirmations. Label by the heading
and use `accessibilityViewIsModal` on mobile. On web, scroll the whole dialog in the overlay
so the fields and actions stay reachable with enlarged text. On native, scroll the body
between the heading and actions. End with `ModalActions`, plain action first and primary last.
Web `formId` lets Enter submit the body form. While busy, hold Cancel, backdrop, Escape or
Android Back and name the work.

### Register screens

| Screen | Interaction to preserve |
| --- | --- |
| [Share classes](../business/register.md#the-share-class-page) | List classes oldest first throughout register tasks. Use compact links with issued count and `classFacts`. Offer Select next to Add below the list only if a class is removable. Reveal the start of the list, replace links with whole-row checkboxes and show Cancel beside Review deletion for removable selections. Keep a 44px checkbox column on web and 44-point targets on mobile. Select all includes protected rows, supports mixed state and appears only for multiple classes. Review removals and reasons for keeping others. Report partial outcomes. |
| [Ledger setup](../business/register.md#opening-a-register) | One card with Share class, Class rights, Shareholders and Review. Omit presets whose code is used. Ask for custom fields only for Another class. Group class fields and record date in a responsive grid. Put step-specific actions together in the footer. On Review, keep Cancel beside confirmation and preserve the saved draft on exit. Block cancellation during submission and recovery. Metadata and rights editors replace the footer and block step changes until saved, cancelled or recovered. |
| [Completed class](../business/issuing-shares.md#class-rights) | Class details, Class rights, then Summary. Keep Edit with details and Delete below the cards. Hide deletion while editing. For authorised preparers link disabled actions to visible server reasons. Confirm the named class and irreversible loss of all its records for everyone. Rights groups start unrecorded. Reveal relevant fields on selection and collect extra conditions in Additional terms. |
| [Shareholders](../business/register.md#choosing-a-person) | Below `md` list only classes held per person. Add and Add shares reuse the same choices. Preserve list filters and page. An opening shortcut hides unrelated steps, rows and source copies while editing a person. Restore the draft on return. Saving a person alone must say no shares were assigned. |
| [Shareholder](../business/register.md#a-shareholders-page) | Lead with holdings and personal documents. End Holdings with one Change holdings action, or Add shares for a person without holdings. Replace the card with eligible actions. Show Transfer out and Transfer in separately, then ask for a class only when necessary. Preserve direction and return to the person on cancellation. Group address and member access under Shareholder details, with history last. Show profile-managed particulars in place of editing when applicable. Show changes before and after side by side or stacked. Documents belong to the person. Add appends files and needs a holding. Confirm deletion once. Keep class-wide documents with rights. |
| [Member access](../business/member-records.md#member-access) | Separate People and Invitations, with dates, status and any deadline. Invite replaces the list. Ask for a reason only on the selected revocation. Distinguish provider acceptance from delivery. |
| [Employee awards](../business/issuing-shares.md#employee-awards-and-vesting) | Show all classes until filtered. Lock the class through preparation and recovery. Link recipient, date and promised, vested and issued counts to the award. Keep Agreement visible while Entitlement hosts vesting or adjustment forms. Hide unrelated actions. Keep correction beside its eligible event. |
| [Issues](../business/issuing-shares.md#ways-to-issue-shares) and [transfers](../business/register.md#non-paid-transfers-between-members) | Use `GroupedRecords` and shared `recordGroups`. Group by pending decision, completed or rejected, newest company date first, undated last. Expand the whole summary for details. Reveal a focused or pending record beyond the cap. Return to records after preparation, except a saved grant can open for review once with current approval and issue permissions. |
| [Corrections](../business/register.md#deleting-a-register-entry) | Keep Changes rows flat with kind, date, signed movements and any different ledger date or reversal. The red Delete button names entry and people in confirmation. Keep opening and particulars records separate, including retained downloads. |
| [Certificates and reports](../business/member-records.md#outputs-at-a-glance) | Select one class for certificates and copies, opening a valid link or sole class directly. Lock it during preparation. Keep class and reversal status visible on certificate rows. Distinguish openings from eligible issues and transfers, filtered results and incomplete pages. Link register readers to supporting documents on the original records outside preparation. Member-only rows have no company action. Packs use company scope. Show one focused preparation with captured preview facts, appropriate privacy guidance and a Cancel/Preview or Cancel/Download footer. |

Keep invitation codes out of logs and query keys. Strip the code from the web address on arrival.
Accept a pasted link or code and retain it through same-tab authentication. Preview the inviting
company, member, intended email and expiry. Only explicit acceptance may link an account.
See [member access](../business/member-records.md#accepting-an-invitation).

### Ownership

Show each company once and keep [switching](#choosing-a-company) available after failed reads.
Never combine companies into a percentage. Label the denominator. Issued shares imply neither
value nor voting power. A member sees their own position and permitted aggregates. With sharing
off, label personal percentages **of your shares** in the list and on the ring. Keep the
denominator clear to screen readers and when the ring is hidden. Missing company totals are never zero.
Use **Register viewer** for a current register reader with no preparation, approval or
recording step. Keep administrator and member labels separate. The label grants no access.
On phones, use compact label and value rows below 370px for three figures or 320px for two
columns, or when a formatted value exceeds seven or nine characters respectively. Otherwise
show four figures in two rows on phones and one row on desktop. Where company totals are
shared, keep the class's percentage of all issued shares with its code. For a positive holding,
align **You hold** and the member's percentage **of class** under the class total. Use
`memberClassPosition` on web and native. Omit the percentage when the class total is unavailable.
Pair labels and values in the class breakdown and let long values wrap.
Keep awards separate below ownership, showing the promise and nonzero quantities with details
on demand. Show the award count beside the member role. Name the class from the authorised
ownership view when available. With no personal position, explain the member’s own balance
and why an award alone has no certificate. Distinguish cumulative issues from
current holdings after transfers. On both clients use the shared award breakdown and dated
history. Distinguish multiple awards by list position before filtering and pair each disclosure
with its award. Wrap long references and quantities within the card.

- Place one ring at the top beside the class list on desktop. Keep the list usable on phones
  or chart failure. Rank classes by issued count. Show full names, codes, counts, percentages
  and any personal position. Preserve colours across search and paging. Keep small and zero-share
  classes selectable. Never group them into Other.
- Hover and keyboard focus link row and segment. Show the exact total or highlighted count in
  the centre without another tooltip. Use short transitions and a small lift. Honour reduced
  motion even when it changes. Reserve space with static, data-free placeholders while loading.
  Show confirmed data directly without entrance animation.
- Select a class by segment or row. Keep the chart and list above the details on desktop.
  In the web drawer layout and on native, show the selected class in place of the overview.
  Keep the company switcher available. Put **Back to overview** beside the class code,
  immediately above the details. Return to the class row on its page or to search if unavailable.
  Native restores the overview scroll position. Keep decisions on the overview.
- Show Class details for authorised readers and Certificates for members in a class they hold.
  Open Certificates from a holding with a header Back action to that Dashboard class.
  Choosing another history here replaces the current view so Back takes one step.
  Direct and menu visits keep normal navigation. Bring a linked or restored class into
  view when its details load. Use a chevron for rows that open detail. No second class filter.
- Only company-authorised readers see ranked holders. Keep exact quantities and percentages
  visible beside bars, stacking above them on narrow screens. Use the full class on a fixed
  0–100% scale across pages. Never inflate small holdings. Holder rows highlight only.
  Keep a stable area for loading, short results and errors. Follow the
  [ownership read rules](frontend.md#lists-figures-and-currency).

## Navigation

The web sidebar (`dashboard/src/components/Sidebar.tsx`) is a `<nav>` labelled "Main" whose pages
are links, grouped under buttons that report `aria-expanded`; the current page's link carries
`aria-current="page"`, and a page that isn't an item marks its nearest parent that is. Below 1024 pixels the header's menu button opens the same sidebar
as a Headless UI `Dialog`: the button reports `aria-expanded`, focus stays inside the drawer while it
is open, and Escape or a choice closes it. The first Tab on a signed-in page reaches "Skip to main
content", which moves focus to the page's heading.

Keep the 208px sidebar's brand and footer fixed while navigation scrolls. Below `lg`, `PhoneBar`
shows the menu or back arrow, title, filters or company switcher and bell. Keep the page `h1` accessible.
Put Dark theme beside Sign out in the footer, with the company below the person's name.
Keep each name on one `text-xs` line in its stored case, truncated with a title. Repeat the
company only for a picker, profile field, multi-company context or exact legal or recovery target.
Protect edits and held work on [company changes](#choosing-a-company). Company selection grants
no authority.

Use the same one-level groups in the drawer and [native menu](mobile.md#navigation).
A group's whole row toggles it. List each page once, overview first. Expand the active group
and show a direct link for a single permitted page.

- **Ledger** groups **Share classes** and **Activity**. Activity links to **Issue shares**,
  **Transfer shares** and **Corrections**. Label the first two actions **Issue** and **Transfer**
  and keep shares in their accessible names. For register viewers, use **Issues** and
  **Transfers** for the same record lists. Keep a direct return to a held task on the web.
  Dashboard's **Set up your ledger** opens Share classes on both clients. An unfinished class
  opens its setup steps where permitted. Readers keep their read view.
- **Shareholders** groups **All shareholders** and **Employee awards**. The menu opens
  awards across classes within the selected company. Keep explicit class links, filters and
  unfinished work scoped to their original class.
- **Documents** groups **Certificates** (`/documents/certificates`) and **Reports**.
  Reports opens Inspection copies. Administrators can switch to Company pack.
- **Settings** groups **Profile**, **Access** where permitted, and **Data and privacy**.
  Profile also opens Account, including Invitations and Your appointments. Only administrators
  see Access, which groups Member access and Team. Direct links still check authority.

Use the same compact pair of links within each section on web and mobile. Only show the pair
when both views are available. Keep direct links, draft guards and the active parent. Each
view still checks its own authority. Accepting an invitation remains available in Account
even without company access. From Account, **Not now** on a member invitation and **Cancel**
or **Done** on an officer invitation return to Account with the same company selected. Direct
invitations keep their own exits. Show the invitation without Team management controls.

Protect unsaved name and address changes when switching away from Profile. Keep the draft
when the user stays. Opening the editor or restoring the original values needs no warning.

In Settings, give each password field its own labelled visibility control. Reopen password
forms empty and masked. Put the length hint with the new password and show
it once. On native, dismiss the keyboard on Save and bring any refusal into view.

Keep personal Profile editing separate from company details. Use compact rows with the label
at left and status, value or action at right for Account and Data and privacy. Use Team's
appointment rows and keep [platform-specific confirmations](../business/participants.md#settings).
Show delegation, source, relevant dates and revocation on appointments. Keep issued invitations
separate. Invite and acceptance each open one inline task. Team's acceptance entry needs no
inviting authority. Keep the invitation draft when closing the editor.

Use `pageTitle` and `WEB_PARENTS` in `dashboard/src/utils/destinations.ts` with shared
`DESTINATION_PARENTS`. Keep sidebar items on one line and section navigation out of page headers.
Direct Settings links need no Back button. Elsewhere `BackArrow` precedes the title or replaces
the phone menu. Name it Back and follow in-app history. With no history, use the named parent
and label it **Back to** that parent. The link always points there for a new tab. Once a
particulars edit resolves its shareholder, return to that person instead of Corrections on Back.
Hide the arrow and lock Cancel for an unresolved transfer. On phones and desktop, Issue shares,
Transfer shares and Corrections return through history with the selected company’s Activity
as their direct-link fallback. Respect held work. Warn before discarding an edited
issue through either route. Changing the recipient counts as an edit even when it replaces the
form. Back within the form retains the draft.

For transfers, warn before leaving an edited draft, including through Cancel. Return to the
opener when possible, falling back to the class’s transfers. The form declares its edit state
with `data-unsaved` so picking a person counts and typing a search alone does not. Keep navigation
locked during submission and uncertain retries. Show retry guidance only after an uncertain result.

`registerPlace` retains company, class and task. On success a web particulars change or transfer
preparation lands on the focused record with its [outcome](#feedback). In the shareholder chooser, put **Back**
below the choices. Return from class to source, then to the
filtered list. **Cancel** closes an existing person’s change. Show a shared class once only if
every available share action has that same sole class.

Each page's title is also the browser tab's title, "<page title> · Ledova", set by `Page`. A page
titled with a person's or company's name (a shareholder's, an award's, an authority request's or a
particulars change's) keeps its destination's title there through `documentTitle`, so the name stays
out of the browser's history. After
a route change, including a Ledger view, focus moves to the page's heading once any closing dialog
has handed focus back, unless the page has already focused something of its own, such as the
register class it opens at. Keep focus in an open dialog and avoid moving it on redirects or
while filtering. In Shareholders, paging focuses the list heading. Back from a current shareholder
returns to the visible link for that person in the same list entry when available.

Focus outlines come in one style: two pixels in the focus colour (`--color-border-focus`), set once
for `:focus-visible` in `dashboard/src/styles/index.css`. Text fields, and the sign-in and sign-up
fields and action buttons, keep their own focus rings.

## Actions

Use `PageAction` for a task and `PageLink` for a link styled as a button. Native uses `Action`.
Keep the same placement, order and wording on both clients.

- Put creation and selection at the bottom right of the page. Keep a record action at the
  right edge of that record. Put controls for repeated inputs below their own group.
- `Actions` wraps buttons at the right edge. `FormActions` adds the rule above a form footer.
  Put Back or Cancel first and the primary action last. Keep one primary action. Use solid
  green for primary, outlined for secondary and red for destructive actions.
- Prefer a short verb when the target is clear. Start the accessible name with the visible
  label and add the object through `context` or `accessibilityLabel`. Distinguish nearby
  actions such as Add allocation and Add document. Keep decisions and recovery explicit.
  Name the item and explain irreversible consequences in the confirmation.
- Allow labels to wrap. Keep phone task buttons at least 44px on web and 44 points on native.
  Check narrow screens, long names, large text and returning to the list. On the web,
  submit through the form so Enter respects disabled submit buttons.
- Keep full-width primary buttons on sign-in and signup forms. On sign-in and signup email
  verification, put password recovery below the divider in the centred footer. Match the
  Get started text style. Web links to Reset password. Native keeps Send reset link as a
  button because it requests an email. On email verification, put Resend code first in
  this footer with the same text style and tap target. Keep Verify alone inside the card.
- Keep navigation, disclosures, form choices, filters and the notification bell distinct.
  Inline links and Show/Hide controls keep their existing styles and accessible tap areas.

Web actions starting requests use `busy` and `busyLabel` to disable and name the action,
including an individual download. Use `useRunningAction` if a hook reports only shared activity.
Rejection previews have their own loading line. Try again and recovery keep their labels unless
also submitting a form. Native `Action` has no busy variant.

Ask before deleting, withdrawing or revoking a saved item. `Confirmation` names the consequence,
offers Cancel and repeats the destructive verb. Keep the original eligibility checks and stay
busy until settled. Register decisions and evidence forms use their own reviews. No browser
`alert` or `confirm`. Unsaved rows, notification dismissal and web sign-out need no confirmation.
Mobile asks before sign-out and disabling biometric sign-in.

## Feedback

Use `Outcome` for a one-line result under the change or on the record reached. Name the record
in words and keep the line until the next action. Mount an empty, visually hidden `role="status"`
region before the update, or focus the destination record. Avoid toasts. Class deletion reports
at the top of Share classes. Sign-in and signup keep boxed outcomes. Mobile confirms password changes
under Security and shows failures in the form.

## Copy

Text uses sentence case: titles, labels, buttons and options capitalise only their first word and
names, such as page names (Back to Shareholders), document names (Terms of Service) and
organisations. An ellipsis is one character, "…"; ESLint refuses three dots in the text of the
dashboard's and the shared package's source. Labels the backend supplies, such as company and
document types and some statuses ("Compliance Warning"), keep its title case. Parts of
mobile's own copy, such as sign-up and its native alerts, use title case or three dots; the shared
strings it shows follow this.

Copy and tone maps meant for both clients live in `packages/shared`.

## Choosing a person

Use a searchable Headless UI `Combobox` for company people. Separate selecting an existing
member ID from explicit creation. Typing alone never identifies or creates a person. Keep
unavailable choices disabled with a reason. A director in documentary evidence is a text field.
See [choosing a person](../business/register.md#choosing-a-person) for eligible records.
Both transfer parties on web must already exist.

- **`PersonSelect`** (`dashboard/src/pages/company/ledger/shared/PersonPicker.tsx`) is used where a
  flow names one person:
  - register setup's shareholder, an investor or non-paid issue under Issue shares, a transfer's
    transferor and recipient, and an employee award's recipient. Setup for a new class reads
    the company directory (`useCompanyPeople`) even before the first class exists. Work on an
    existing class uses its validated members and award recipients (`usePeople`).
  - member invitations, which list the company's current and former holders in every class and its
    award recipients (`invitationMembers`), without addresses. The app's invitation form uses the same
    choices, matching and 50-match limit in its own searchable list, and its employee award form the
    same list with **New person** first.
- **`SearchSelect`** (`dashboard/src/components/SearchSelect.tsx`) is used by a shareholder's
  **Documents** to choose the attachment's share class from that person's recorded holdings. The
  app has the same control (`mobile/src/components/SearchSelect.tsx`), which its person lists wrap.

How the list behaves:

- **Opening and searching:**
  - The label sits above a text field, and the field, its toggle button and the list all carry it.
  - The list opens on focus, so a short list can be browsed.
  - Typing narrows it to the entries whose text contains every typed word, ignoring case and
    accents. The text is what the entry shows, apart from why it can't be chosen: a person's name,
    address, award marker and record reference, and the flow's own detail.
  - Focusing or clicking the field selects its text, so typing replaces it.
- **What each person shows:** the name, then a muted line with the address, "Award recipient without
  shares" or "No shares yet" where applicable, and the flow's own detail, such as the shares held. A short record reference appears only
  when two people share a name and address. Assistive technology reads the option as one name
  joined by " · ".
- **The first entry:** **New person** comes first wherever a flow can add someone. It steps aside
  while a search finds someone and returns when the search finds nobody or is cleared.
- **Long lists:** at most 50 matches are listed, with a note giving the total. Someone further down
  is reached by typing more of their name; the full list of people is on Shareholders.
- **Announcements:** while the list is open, a polite status region announces the number of
  matches, or "No people match …".
- **Choosing with the keyboard:**
  - Enter chooses the highlighted entry. After typing, that is the current choice if it still
    matches, otherwise the top match; or it is the entry reached with the arrow keys. Tab with a
    match leaves the field on the highlighted entry in the same way.
  - Enter or Tab with no match and no arrow-key move keeps the current choice, and so do Escape and
    clearing the text before leaving the field.
  - A choice can be replaced but not emptied, since every flow starts with **New person** or needs
    someone.
- **Choosing again:** picking the entry already chosen changes nothing.
- **Unavailable people:** someone who cannot be chosen, such as a person already added to a register
  setup draft, stays listed, disabled, with the reason.
- **Shared logic:** `peopleFrom`, `personChoices` and `personRequest` are in
  `packages/shared/src/utils/people.ts`, and the matching is `searchEntries` and `searchMatches` in
  `packages/shared/src/utils/search.ts`.

The 50-match rendering limit bounds the displayed list, not the download. Search currently runs
over the people already read. Switch to server search at about 2,000
company people, or earlier if measured loading or typing costs warrant it. Keep the same selector
when switching: delay requests while typing, cap results, discard replies for superseded queries
or account/company scopes, retain the selected record, and show loading, no-match and failure
states distinctly. Do not present a failed search as an empty result or create a duplicate person
after an uncertain save. Follow the same owner and original-request guards as other register writes.

These rules are checked in review. The dashboard suite drives the list in register setup (typing a
name and pressing Enter), a transfer and member invitations.

## Choosing a company

On web, Dashboard is the only place to change company context. With several companies, a company
icon named and titled **Switch company** opens the compact popover in the page heading's top-right
actions. Inside it, `CompanyPicker` (`dashboard/src/components/CompanyPicker.tsx`) uses the same
searchable list as [choosing a person](#choosing-a-person), showing company names and useful muted
details, never internal identifiers. The list sits in the panel beneath its search field, without
a toggle and without opening on focus (`SearchSelect`'s `inline`), so opening the popover lists the
companies with the current one ticked. Its label remains accessible but visually hidden. An accepted
switch request closes the panel and returns focus to its icon; the existing form confirmation and
held-work guards still decide navigation. Company selection has no separate row above the ownership
view; class exploration keeps its breadcrumb. The app's **Switch company** opens the same popover and
list, with the same companies and details, its search field starting empty; choosing the current
company only closes it. With several companies and the sidebar tucked away, use the Dashboard
subtitle for the selected company on both clients. Keep one switcher.

A single company opens directly and hides the switcher. With several companies, an address that names
no company, including sign-in, opens the company the person used last in this browser (remembered per
account by `dashboard/src/utils/lastCompany.ts`), or the first company in their list when that one is
no longer available or none was chosen yet. If an explicit address names an
unavailable company, Dashboard offers **Open your company** when only one company remains, without
silently replacing the address's scope. Other company-related pages inherit the selection through their
address and task links; the sidebar footer identifies it without another company picker or passive
page label. When the selected company is unavailable, `CompanyContextNotice`
(`dashboard/src/components/CompanyContextNotice.tsx`) links to Dashboard. An explicit company link is
never silently replaced with a different company. Valid company and record links still open directly.
For a Ledger record link without a company, the record page adds it once. A saved setup waits
for the company in the address to match the listed class before showing the review. This keeps
a pending address update from undoing Cancel.
Account-wide Profile, own appointments and invitation acceptance do not depend on the selected company.

Share-class, person and other record choices stay with their tasks. These rules and the
company-change safeguards are checked in review and the existing dashboard journeys.

## Choosing from a short fixed list

A question with a few fixed answers shows them all as radio buttons, so nothing has to be opened to
see the choices. `Choices` (`dashboard/src/components/Choices.tsx`) is a fieldset whose legend is the
question, with one native radio button per answer and one answer per line, at least 44px tall below
`sm` and 36px on wider screens, so long answers and large text keep the buttons in one aligned column; the
arrow keys move between answers. The app's `Choices` (`mobile/src/components/Field.tsx`) lays its
answers out the same way, each row at least 44px tall. Both ask for:

- a new share class's **Start with** preset;
- the type of a new share class set up as **Another class** (the app also uses it when a class's details are edited; the web uses a select there);
- the kind of issue on Ledger's Issue shares task, which opens that kind's form in place.

A question with no answer yet shows no button chosen. The answer takes effect with the form or
filter it belongs to. [Compact filters](#lists-search-filters-and-paging) use labelled selectors to
keep their secondary panels small.

## Choosing from a bounded list

A list too long for radio buttons that still cannot grow with the company, such as a company's
share classes or document types, or someone's appointments, is a
native select in `SelectField` (`dashboard/src/components/SelectField.tsx`): the label above the
field and options named in words:

- an appointment reads as the date it was made, then its actions, so a phone keeps the date in view.

These lists add a short record reference only to options that would otherwise read the same,
as with people who share a name and address; a delegating appointment adds the time it was made
instead.

[Share classes](#navigation) keeps the selected company regardless of class count.
Creating a new class remains the explicit **Add** action beneath Share classes.
Creation keeps links to unfinished classes as recovery if an existing code is chosen; normal web
continuation uses the class row. The app still offers classes already started but not opened as
links in a sentence. Both clients offer the new class's kind as radio buttons, so choosing never
moves the page by itself. Sign-up keeps its own presentation: its
company type is Headless UI's `Select` inside the field so the label names it.

## How the choice rules are enforced

An ESLint rule in `dashboard/eslint.config.js` refuses a `select` element written in the dashboard's
source and names the three controls. It does not see Headless UI's `Select`, which `SelectField` and
sign-up's company type use, or test files. Which
control fits which list is checked in review against this page.

## Lists, search, filters and paging

Separate record browsing from selection. Page growing lists on the server and search the full
permitted result set. Use these patterns on both clients.

- **Search.** `ListSearch` in `dashboard/src/components/List.tsx` is labelled, shows Clear,
  waits 300 ms after typing and matches every word ignoring case. Announce matches politely.
  Shareholders filters its already-loaded register locally with accent-insensitive `searchRows`.
  Dashboard searches classes locally and pages holders on the server.
- **Filters.** Place `FilterPopover` in the heading's top-right actions. Name and title its
  icon **Filters**. Use `Page.actions` or contribute through the `PageActions` portal. Hidden
  views must explicitly omit header controls. Keep state with its owner. Support keyboard,
  Escape and outside dismissal, scrolling inside viewport bounds. Opening the panel or editing
  a draft starts no new results read. Keep the class visible and respect unfinished work.
- **Applying filters.** Shareholders puts Search people above Share class and applies class
  changes immediately. Keep Clear on one line beside search. Show the selected class code in
  the results heading, even for no matches. Bring new results into view when criteria change.
  Dismissing an unchanged filter keeps the list position.
  Certificates retains dismissed drafts. Apply writes `class`, `q`
  and `certificate_status` to the address. Clear keeps the class. Both close the panel and
  return focus to its button. Filter company entries on the server before paging.
- **Address.** `useListParams` keeps search (`q`), filters and page in the URL. Typing replaces
  the history entry, changing filter or page adds one. Reset to page one when narrowing. An
  unavailable server page returns to the first, a local list shows its last. Native detail
  screens keep the underlying list mounted. Dashboard keeps class search and paging separate
  from the selected class's holder page.
- **Tables.** Use `Table` with a screen-reader caption, `scope="col"` headers and row headers
  in the first cell. Keep horizontal scrolling inside one `Section`. Aligned lists use
  `TABLE_SCROLL_CLASS` and `TABLE_HEADER_CLASS`. Keep muted headers on the card surface, subtle
  dividers, right-aligned tabular quantities, native cell padding or aligned column grids.
- **Numbered pages.** Use `Pager` inside the card below a list people return to. Show the
  range, then Previous, page number and Next for multiple pages. Keep the pager while loading.
  Dim existing rows and mark them busy during paging. Withhold ownership figures until reread.
  Scroll back to an off-screen list top on page change (`PageScroll` in the app). Use
  shared `PAGE_SIZE` (10) and `pageOf` (`packages/shared/src/utils/paging.ts`) on clients.
  The API defaults to 25 and permits up to 100.
- **Feeds.** Use `LoadMore` for newest-first notifications, entries and former shareholders.
  Name the resource and work while loading. Preserve earlier rows and label incomplete results
  on [failure](#loading-empty-and-error-states). Lists bounded by one person read every page.
- **Short groups.** Use `moreLabel` in `packages/shared/src/utils/record-groups.ts` for
  **Show all N …** and **Show fewer …**. Cap applicable issue, transfer and correction groups
  and vesting events at `RECORD_GROUP_CAP` (5), movements inside a row at `ENTRY_CHANGES_CAP` (2).

**Keep register decisions mounted.** Each share class's allotments, transfers,
imports, particulars changes, awards and grants, and company member access, read every
page. Each record keeps its own recovery for an uncertain reply, and a newer record shifting the
pages would unmount the oldest loaded one and lose it; these lists grow only with one company's
register decisions. Revisit this if registers grow large ([decision](../decisions.md#clients-and-api-types)).

Use `Table` except for compact chart legends with their own captions and header scopes.
Open an import snapshot's allotments in the Allotments dialog. Reserve Details for a record page.

## Loading, empty and error states

- Use `<Page loading>` for a first read, `Loading` for a section and a labelled status spinner
  for a whole step. Name the resource in a muted `role="status"` line. `AccountCheck` covers
  preferences. [Route guards](frontend.md#routes-audiences-and-guards) and signup use their own
  checks and retries.
- A failed read or refresh shows `LoadError` where the rows would appear, including notifications.
  Name the failure in `role="alert"`, adding a consequence or cause only when useful. Attach that
  description to Try again and disable it during retry. Keep shared reasons and original-action
  recovery text visible. Follow [data freshness](frontend.md#automatic-data-freshness).
- Show an empty state only after a complete read. Keep the section title, one muted sentence
  scoped to the class or record and at most one action. Describe no matches for narrowed results.
  Use shared copy in `packages/shared/src/constants/business/`. Suppress empty web register entry
  and particulars sections where appropriate.

## Forms

- **Fields.** A web form field is `Field` (`dashboard/src/components/Field.tsx`): Headless UI's
  `Field`, `Label` and `Description` around a `TextInput` or `TextArea` with the `FIELD_CLASS` look,
  or around Headless UI's `Select` in `SelectField`, so the label, the hint and any error are linked
  to the control and an error sets `aria-invalid`. The label sits above the control. In the app, a multiline
  `Field` starts at the web textarea's height: two rows unless the web sets more. A standalone optional
  field ends with "(optional)"; an optional group declares this once in its heading, without repeating it
  on each field. Repeatable sections added on demand use plain headings, such as
  **Allocation history** and **Documents** in ledger setup; an empty section requires no entry.
  Labels use the group's context instead of repeating its name: **Documents** contains **Category**
  and **File**, with a numbered accessible group name distinguishing each attachment.
  Omitting a repeated optional marker does not make the field required. A sentence about one field is that field's hint. Choices, the searchable pickers, the list search
  and checkboxes that need no check keep their own controls, and sign-in and sign-up keep their own
  look on the same Headless parts.
- **Limits.** A text field's `maxLength` comes from `FIELD_LIMITS`
  (`packages/shared/src/constants/business/field-limits.ts`): one constant per kind of backend field,
  equal to its serializer or model limit, such as `NAME` (255), `REASON` (1000), `REGISTER_SHARES`
  (78 digits) and `AMOUNT` (21 characters). A field the backend leaves unbounded, such as a
  profile's residential address, has none. Numbers are text inputs with `inputMode`.
- **Files.** A web upload is `FileField`, a `Field` around a file input. It applies `UPLOAD_RULE`
  (`field-limits.ts`), the server's rule: a PDF, PNG or JPEG whose type matches its extension, up to
  10 MB. Its empty control reads **Choose file**, showing the filename after selection while keeping
  the native picker, keyboard focus and accessible label. Read the name from the draft on both
  clients, including after an access recheck or when a conditional picker reopens.
  Most forms omit the routine hint. A form that
  shows it passes `showUploadHint`, and its hint then starts with "PDF, PNG or JPEG, up to 10 MB."
  (class rights, bringing records, award adjustments and document attachments). Validation stays
  visible: `uploadRefusal` turns away any other file as it is chosen, with "Choose a PDF, PNG or JPEG
  of up to 10 MB." on the field. The app's `FileField` (`mobile/src/components/Field.tsx`)
  is the same **Choose file** control over the system's file picker, with the same rule, hint and refusal.
- **Date fields.** A date field is `type="date"` in the shared `TextInput`, bounded with `min` and `max`
  wherever the server has a rule, and its label or message names the time zone where it matters.
  Validate typed dates with `isCalendarDate` before comparing or formatting them. The
  base styles (`dashboard/src/styles/index.css`) turn off WebKit's own date styling, so iOS Safari keeps
  a date field at the width and height of the other fields.
- **Stepped forms.** Show one step in one card. Keep inactive fields mounted through Back.
  Use named fieldsets in a responsive grid, stacking in reading order. Put the issue summary
  beside company authority. Keep exact company names on declarations and review targets.
  On Continue and Back, reveal the active step below the header. For issues and transfers,
  give validation priority with the web error summary or the first invalid native field.
  Keep the issue summary in inline rows and the Before and After ownership columns in view
  on phones. Stack transfer balances as before → after under each name on phones. Changing
  recipients clears re-entered particulars. Choosing the recipient as sender clears the recipient.
  Continue checks only the current step without writing or uploading.
  Final validation opens the first invalid step. Hold submitted requests for recovery.
- **Ledger steps.** `FormSteps` takes `onSelect` and `reachable` from `useImportPreparation`'s
  `goTo` and `stepReachable`. Earlier steps open directly and later ones check the current
  step first. On narrow screens, keep each word intact and wrap steps if needed.
  Reaching Review saves the draft. Going back retires that review for editing,
  then opens the chosen step with the draft intact. Never remount on the form's own save.
- **Allocation history.** Start empty. Keep one web editor expanded. **Add allocation**
  validates the active entry and folds it into a date, shares, paid and unpaid summary with
  Edit and Remove. Preserve unfinished input on switching and open the invalid entry on
  error. Never collapse on blur. Put Remove below open allocation or document fields.
  Add or Save completes the shareholder. Historical quantities neither set nor limit current
  holdings. New paid and unpaid blanks default to zero. Preserve stored unknown amounts.
- **UTC dates.** Register and company dates are UTC calendar dates: `utcToday`
  (`packages/shared/src/utils/date.ts`) is their default and their `max`, so a date the server
  would refuse as in the future can't be picked. If the device's calendar day differs, explain
  the UTC limit and show the latest available date beside the Ledger opening date.
  Team invitation deadlines and appointment and authority request expiries fall at the end
  of the chosen UTC day. Invitation deadlines must be within the next 30 days.
- **Other bases.** An inspection copy's request date is a Sydney date (`sydneyToday`).
- **Helpers.** `isCalendarDate` checks a typed date, and `addCalendarDays` moves a valid one. An ESLint rule in `dashboard/eslint.config.js` refuses `toISOString()` sliced or
  split into a date in the dashboard's source.

## Validation

Validate on submit, keeping submit enabled unless busy or unavailable. Explain unavailable
actions. Check only fields the action needs. Filters keep their own rules. An identical retry
of an interrupted request skips fresh form validation.

- **Fields.** `useErrorSummary` keys problems by field. Web `ErrorSummary` takes focus on
  each submit and lists links in a `role="alert"` region. Focus the labelled control or
  first control. Repeat each error on its field with `aria-invalid`. Use `CheckboxField`
  for required acknowledgements. Remove resolved problems as the user edits. Clear the
  summary on success or reset. Register import names shareholders and allotments instead
  of linking. Mobile forms using the hook show inline errors without the summary.
- **Shared rules.** Use `useSignInForm`, signup hooks and `useFieldErrorSummary` for auth.
  A registered email error links to sign-in. Reuse `PASSWORD_PROBLEMS`, `INVITATION_CODE_PROBLEM`
  and `NEW_PERSON_PROBLEMS`. Trim a pasted code before applying the length limit.
- **Dates.** `useIncompleteDates` tracks `badInput` on keystrokes, input and blur so a
  partial optional deadline or expiry cannot disappear as an empty field. Check mobile dates
  as typed `YYYY-MM-DD` values.
- **Requests.** Render `Failure` with one `role="alert"` sentence from `failureSentence` in
  `packages/shared/src/utils/errors.ts`. Include server field errors via `apiErrorSentence`
  or a safe message naming the failed operation. Never expose raw transport text. Sign-in,
  signup, company details and password changes also map server errors to fields via `readApiError`.
- **Refusals.** Resolve codes first with `refusalSentences` for unmet requirements and
  `refusalSentence` for a refused request. Use family copy in `packages/shared/src/constants/business/`.
  An unknown code gets the generic requirement message or caller's fallback. Never render
  code lists as sentences.

## Dates, numbers and identifiers

Figures, amounts and dates are formatted only by the shared formatters in `packages/shared`, never
by a local helper or a browser `toLocale…` call:

- **Dates** use `formatDate` ("20 October 2026") or `formatShortDate` in compact rows
  ("20 Oct 2026"). Read calendar dates in UTC to preserve the recorded day.
- **Date-times** use `formatDateTime`: "20 Oct 2026, 2:30 pm", in the viewer's local time and the
  same in the browser and the app. It builds the text from the date's own fields with three-letter
  month names, so no engine's joining word ("at") or month abbreviation ("Sept") reaches the screen.
  A calendar date passed to it shows as a date, never with an invented time.
- **Share counts** use `formatShareCount`, a count with its noun uses `shareCount` ("1 share",
  "1,315 shares", or with a qualifier, "1 issued share") and a signed change uses `shareChange`
  ("+1,000"). Gathered in `packages/shared/src/utils/formatting.ts` with `sharePercentage`.
- **Share percentages** use `sharePercentage` in visible text and accessibility labels. Round
  half-up to two places. For partial holdings that round to zero or the full total, show
  `<0.01%` or `>99.99%`. Keep `0.00%` and `100.00%` for exact values. Without an issued total,
  show "Not recorded". Use the original counts for calculations and chart sizes.
- **Amounts** use `formatMoney`, which names its currency: "AUD 1,234.50".
- **On screen** the dashboard's records format their dates, share counts and amounts: register
  records, team invitations and confirmations. A
  register's amounts paid and unpaid show as recorded, without `formatMoney`, because the
  register cannot name a single currency for them
  ([amount paid](../business/register.md#amount-paid-and-date-entered)).
  Mobile's signed-in screens format their dates the same way.
- **Status codes** read as words, never as the code or a code with its underscores replaced: the
  server's `statusDisplay` where a record carries one (companies), else a
  shared label map (`packages/shared/src/constants/business/labels.ts` for member invitations and
  appointments, and `REGISTER_ENTRY_COPY.ENTRY_KINDS` for register entry kinds). Mobile shows no status codes and uses the same shared maps.
- **Identifiers.** Show names, dates and amounts. Hide internal references, user numbers,
  company IDs, register sequences and fingerprints. When only a reference distinguishes two
  options, use `shortReference` (the first eight characters) in visible and accessible names.
  Name entry corrections and reversals by kind and date. Keep attribution in record details.
- **Enforcement.** An ESLint rule in `dashboard/eslint.config.js` refuses `toLocaleString`,
  `toLocaleDateString` and `toLocaleTimeString` in the dashboard's source, beside the rule that
  refuses inline ISO date slicing ([forms](#forms)). Mobile's ESLint configuration has neither
  rule.

Next: [frontend](frontend.md), [mobile](mobile.md) and
[the register's person choice](../business/register.md#choosing-a-person).
