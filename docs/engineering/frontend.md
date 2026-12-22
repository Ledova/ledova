# Frontend

[Engineering](README.md) · [Documentation](../README.md)

Use this guide for web and shared code. See [frontend UX standards](frontend-ux.md) for
interaction rules, [mobile](mobile.md) for native behaviour and [Pages](#pages) for routes
and their business guides.

- [Clients and the shared package](#clients-and-the-shared-package)
- [Frontend layout](#frontend-layout)
- [Frontend layers](#frontend-layers)
- [Frontend rules](#frontend-rules)
- [Adding a page or feature](#adding-a-page-or-feature)
- [Routes, audiences and guards](#routes-audiences-and-guards)
- [The signed-in frame](#the-signed-in-frame)
- [Client sessions and caches](#client-sessions-and-caches)
- [Automatic data freshness](#automatic-data-freshness)
- [Lists, figures and currency](#lists-figures-and-currency)
- [Recovering a submitted company request](#recovering-a-submitted-company-request)
- [The shared register client layer](#the-shared-register-client-layer)
- [Design tokens and themes](#design-tokens-and-themes)
- [Pages](#pages)

## Clients and the shared package

`dashboard/` is the signed-in web app (React, React Router, TanStack Query, Vite and Tailwind CSS
v4), `mobile/` the Expo React Native app ([mobile](mobile.md)), and `site/` the public website
(React, TypeScript and Vite; static output, no API calls).

`packages/shared` is consumed from source: `main` and `types` in its `package.json` point at
`src/index.ts`, with no build step or `dist/`, and `react` and `@tanstack/react-query` are
`peerDependencies` supplied by the importing client. The dashboard resolves the package through the
root npm workspace link (`node_modules/@ledova/shared` to `packages/shared`), and Vite and `tsc -b`
follow the symlink, so the sources are transformed and type-checked as application code. Mobile
resolves it through Metro ([shared package resolution](mobile.md#shared-package-resolution)). The
site cannot import it, because its Docker context is `site/`. The package declares
`"sideEffects": false`, so the dashboard's bundler drops shared code no module imports.

Clients import from `@ledova/shared`. Its service, hook and utility indexes expose only the
names clients and tests import. Keep internal helpers in their modules and use relative imports
within the package.
`make check-self-imports` flags a package importing itself by name.

The account audience (`company`, `investing` or both) selects navigation, not company authority
([company authority boundaries](README.md#company-authority-boundaries)). Clients scope caches and
pending actions to the selected company and the session.

## Frontend layout

`dashboard/src/main.tsx` mounts styles, fonts and the query, API and router providers.
`App.tsx` keeps the member-record provider around `Layout` and the route table.
Organise `pages/` by address. A top-level page folder is an area.

`packages/shared/src/` holds `constants/` (endpoints, timing, destinations, tokens and business
copy), `generated/api.ts` (OpenAPI output, never hand-edited), `types/` (derived contracts),
`services/` (one function per API operation), `hooks/` (shared queries and `ApiClientProvider`)
and `utils/` (pure helpers and store factories with injected storage). Profile and operator reads
live here. Clients retain platform-specific session, cache and result policies.

Use [mobile architecture](mobile.md#architecture) for native folder names. The standalone
`site/src/` uses a flat `pages/` folder, `components/` and `styles.ts`. Only the file naming
conventions apply to the site.

## Frontend layers

Use `dashboard/src/pages/documents/certificates/` as the reference page.

| Dashboard layer | Responsibility |
| --- | --- |
| `routes/` | Route tables, guards, access reads and guard states. Import only page entries. |
| Page `index.tsx` | Route parameters, hash, navigation state, owner boundary and `Page` sections. Read through hooks. |
| Beside the entry | That page's sections, dialogs, hooks and helpers. Move common files to the nearest enclosing `shared/`. |
| `components/` | Frame, public layout, cross-area UI groups and kit. Keep queries and domain rules outside the kit. |
| `hooks/` | App-wide hooks without JSX, including identity, sign-out and theme. |
| `services/` | Browser bindings, including `apiClient`, `queryClient` and device stores. Keep API operations in the shared package. |
| `utils/` | Web paths, browser helpers and session resets. No React or API calls. |
| `styles/` and `testSupport/` | Stylesheets and cross-folder test helpers respectively. Only test support reaches shared fixtures. |

### Dependency direction and placement

Imports point down this chain, never up or sideways: `App.tsx` → `routes/` → page entries → page
files → `shared/` folders → `components/` → `hooks/` → `services/` and `utils/` →
`@ledova/shared`. Only `App.tsx` imports `routes/`; `routes/` imports a page by its folder, never
its other files; nothing outside `pages/` and `routes/` imports `pages/`. A page file imports its
own folder and the `shared/` folders of its own and enclosing page folders, never another page's
files, its parent's included. In `components/`, the frame may use groups and the kit, groups may use
the kit, and kit files use neither.

To place a file, ask in order and stop at the first yes:

1. Is it an API call function or an API-derived type? `packages/shared` (`services/`, `types/`).
2. Is it logic both clients need, built on the same libraries, and not UI? `packages/shared`,
   deleting the client copies. (Logic each client builds on its own platform libraries stays per
   client.)
3. Is it a route element, a guard, or a state only guards render? `routes/` (path constants go in
   `utils/paths.ts`).
4. Is it a browser binding (the axios instance, a device store)? `services/`.
5. Does one page use it? That page's folder, beside its entry.
6. Do several pages under one page folder use it? The `shared/` folder of the lowest page folder
   holding them all (`pages/company/shared/`, `pages/company/ledger/shared/`).
7. Otherwise (two areas or the frame): `components/` for UI, as a group folder when it has parts,
   hooks or a provider that renders it; `hooks/` for a hook without JSX; `utils/` for any other
   helper or a web-only path.

Move a file in the change that gives it a second user, and back down when one user remains, as a
move with no behaviour change that repoints its importers, `vi.mock` paths and cited document
paths.

### When not to add a folder or layer

The [principles](README.md#principles) apply; in particular, do not add:

- a `components/` or `hooks/` subfolder in a page, or a folder for one component: file names
  already tell sections, hooks and helpers apart;
- a `shared/` folder before two pages import the same file, or a top-level file before a second
  area, a guard or the frame needs it;
- an `index.ts` barrel in the dashboard, except the entry of a `components/` group;
- a hook or service that only passes `apiClient` to a shared one, or a dashboard API module (add the
  call to the shared services);
- a context for state one page owns, or a provider in the frame unless its flow must outlive the
  page;
- a new top-level folder (`features/`, `contexts/`, `types/`), or shared-package code only one
  client uses other than an API call or a contract type.

## Frontend rules

- **Data access.** Components render and call actions. Each query and mutation, with its key,
  owner guard and invalidation, lives in a `use<Thing>.ts` hook, and only `main.tsx`, hooks and
  `services/` import `apiClient`. A thin read hook may return its query as it is; a hook that shapes
  its result names the fields `isLoading`, `hasError`, `isRefreshing` and `retry`
  (`packages/shared/src/hooks/useOwnershipCompanies.ts`). Older hooks may expose different names.
- **Account boundary.** Work bound to the signed-in account takes its owner from
  `useSubmissionOwner`, and the page renders it in an inner component keyed by the owner, so pending
  work never crosses accounts. Reuse the hook's `preferences` result when the same component
  needs account state. Query keys carry the owner and every request passes
  `ledovaSubmissionGuard`, which `apiClient` checks, so a late reply cannot reach another account
  (the owner key in `dashboard/src/pages/home/OwnershipBrowser.tsx`, the guard in
  `packages/shared/src/hooks/useRegisterGrants.ts`). Mobile adds the session epoch
  ([session scope](mobile.md#session-scope)).
- **API client.** Shared services take the axios instance first. Shared hooks read it with
  `useApiClient()` and never take it as an argument; dashboard hooks import the `apiClient`
  singleton provided in `main.tsx`. While authentication or preferences are fetching, failed
  or invalidated for a confirmed session, `dashboard/src/services/apiClient.ts` blocks non-GET
  requests except `SESSION_CALLS` (sign-in, sign-out, signup, password reset, email verification,
  resend and token refresh). Keep the submission guard on the single CSRF retry.
- **Query keys.** The module that owns a query keeps its key or key factory local until another
  module needs it, then exports that single definition. Every other
  reader and invalidation imports it; a key both clients use is exported from the shared hook, as
  `AUTH_QUERY_KEY` is. A key is its resource's root (kebab-case for a new root), then the owner for
  account-bound data (anything read or written for the signed-in account), then parameters. It never
  starts with another resource's root, and an invalidation names the narrowest prefix that covers
  the change. Every signed-in company list starts with `ownCompaniesKey(owner)`.
  Leave existing unscoped account-bound keys unchanged pending an owner decision.
- **Paths and titles.** Link and navigate with `DESTINATIONS` paths, filling parameters with React
  Router's `generatePath`, or with the web-only paths in `utils/paths.ts` (the company dashboard,
  sign-in, sign-up and `SIGNUP_STEPS`); source writes no literal path. Titles come from
  the web `pageTitle` mapping used by `signedInRoutes`
  ([routes, audiences and guards](#routes-audiences-and-guards)); a page overrides it with `PageTitle`
  for a hash view or to show its record's name.
- **Errors and waiting.** A failed request reads as a `role="alert"` sentence, the kit's `Failure`
  ([validation](frontend-ux.md#validation)). Read a status with `failureStatus`, never an inline
  cast. A page's first read renders `<Page loading>`; a failed read shows `LoadError` with Try again
  ([loading, empty and error states](frontend-ux.md#loading-empty-and-error-states)).
- **Formatting.** Figures, amounts and dates use the shared formatters (`formatMoney`,
  `formatShareCount`, `shareCount`, `shareChange`, `sharePercentage`,
  `formatDate`, `formatDateTime`;
  [dates, numbers and identifiers](frontend-ux.md#dates-numbers-and-identifiers)).
  Never define a local formatter or pass a displayed amount through `Number` or `parseFloat`.
- **Naming and exports.** A page folder takes the last fixed segment of its address and sits in the
  folder of the nearest page whose fixed address begins its own: `/company/ledger/:uuid/transfer`
  is `pages/company/ledger/transfer/`. An address that only adds a parameter to that page is `detail/`
  (`/company/ledger/:uuid` is `pages/company/ledger/detail/`), and a `detail/` folder never holds sub-pages;
  an address that renders another's page (`/member-records`, `/company/ledger/setup`) has no
  folder, and the not-found page is `pages/not-found/`. Page folders and `components/` groups are
  kebab-case (`member-records/`, `not-found/`). A file is named after its main export, or after what
  small siblings share (`fieldClass.ts`): `PascalCase.tsx` for a component, `use<Thing>.ts` for a
  hook without JSX (`use<Thing>.tsx` for the two Ledger issue hooks, `useInvestorIssues` and
  `useNonPaidIssues`, which return the rendered parts and the record rows their class page groups,
  and for the shared `useApiClient.tsx`, which also holds `ApiClientProvider`),
  `<Thing>Provider.tsx` for a provider, `PascalCase.ts` for a React context,
  camelCase `.ts` for a module without React. Components and hooks are function declarations. A page
  entry default-exports its page and nothing else; other exports are named, and only when another
  file imports them.
- **Types.** Types and interfaces use PascalCase and properties camelCase; query parameters keep the
  API's snake_case names. Entities use their bare name, queries `{Entity}QueryParams` and non-CRUD
  calls `{Action}Request` and `{Action}Response`, composed from the shared pagination, ordering and
  date-range types; `packages/shared/eslint-naming-rules.js` enforces these names, the snake_case
  query-parameter fields and the utility-type preferences on `packages/shared/src/types/`. Clients
  type-check against the generated contracts ([the API type drift
  gate](gates.md#the-api-type-drift-gate)).
- **Imports.** In non-test source relative paths never climb: import your own folder with `./` and
  everything else through an alias in `dashboard/tsconfig.app.json` (`@components`, `@hooks`,
  `@pages`, `@services`, `@utils`) or as `@ledova/shared`
  ([shared package imports](#clients-and-the-shared-package)). The
  [frontend import gate](gates.md#the-frontend-import-gate) skips tests and `testSupport/`, which
  use `../` paths, including tests importing other pages and `packages/shared/tests/fixtures`.
- **Tests.** A test sits beside the file it covers and takes its name (`index.test.tsx` for a page
  journey); helpers for tests in more than one folder live in `testSupport/`, as in
  `dashboard/src/testSupport/`. A move updates `vi.mock` paths in the same change, because a mock whose
  module no longer holds the export stops mocking without failing, and keeps every case
  ([test policy](testing.md#test-policy)).

Enforced today: ESLint and Prettier (`make lint`, with the shared type naming rules),
[the type-check gate](gates.md#the-type-check-gate) with the typed `PAGES` and sign-up maps,
[the comment gate](gates.md#the-comment-gate),
[the logging privacy gate](gates.md#the-logging-privacy-gate), the self-import gate,
[the frontend import gate](gates.md#the-frontend-import-gate) and
[the API type drift gate](gates.md#the-api-type-drift-gate). The frontend gate covers `routes/`
and `pages/` import direction, climbing relative paths and `apiClient` placement. Other placement
rules, data access, query keys, paths, naming and test placement remain review checks.

## Adding a page or feature

1. Add the page to `DESTINATIONS` (`packages/shared/src/constants/ui/destinations.ts`) with its
   address, title and audience.
2. Create its folder by the [naming rule](#frontend-rules) with an `index.tsx` that default-exports
   the page rendered in `Page`.
3. Declare it in `dashboard/src/routes/lazyPages.ts`, so it loads on demand, and add it to `PAGES`
   (`dashboard/src/routes/pages.tsx`); TypeScript refuses the table until both exist, and
   `signedInRoutes` adds the title and `ProtectedRoute`.
4. Read and write through a `use<Thing>.ts` beside the entry over shared services. A new endpoint
   gets its service and contract types in `packages/shared` first; add a shared hook when mobile
   needs the same logic.
5. Build it from `Page`, the ledger blocks, `Modal` and `Field`
   ([signed-in page conventions](frontend-ux.md#signed-in-page-conventions)), one `PascalCase.tsx` per section or
   dialog. Put section navigation in the sidebar by its `DESTINATIONS` key; use `LinkRow` or a
   contextual action for an individual record or task.
6. When a second page needs one of its files, move the file by the placement rule in the same
   change.
7. Describe the page in its business section and add its [Pages](#pages) row.
8. Add small, focused tests for the page's core journey, then run `make preflight`.

A feature inside an existing page follows steps 4 to 6 in that page's folder. A sign-up step is a folder under
`pages/signup/`, added as a key to `SIGNUP_PATHS` (which derives `SIGNUP_STEPS`) and to the step map in `routes/`.

## Routes, audiences and guards

`dashboard/src/routes/AppRoutes.tsx` combines the typed signed-in map with signup,
`/signin`, `/reset-password`, `/member-invitation`, `/company/dashboard` and the not-found route.
One `Suspense` uses `RouteLoading` on first load. `signedInPage` keeps the guard and page while
the next lazy page loads. `LoadFailure` offers a reload on rendering or import failure.

`canOpen` admits each audience to `everyone` and its own pages. Dual-role accounts can open both
audiences and unknown roles only `everyone`. `ProtectedRoute` waits for authentication, profile
and the signed-in frame, redirects signed-out visitors to sign-in and unfinished accounts to
`SIGNUP_RESUMES_AT`. A refused address is replaced by `landingFor(role)`, Ledger for a company
or dual-role account and Home otherwise. The API checks row access independently and returns
404 for a refused row.

`RootRedirect` at `/` is the destination after sign-in. It resumes an unfinished account at
Account type, or Company registration for company access with a multi-word name. A pending
member invitation takes precedence over Dashboard for a finished account. **View my records**
carries the invitation's company even when another was previously selected.

`CompanyContextProvider` and `useCompanyContext` share the
[company selection](frontend-ux.md#choosing-a-company). Carry `company` in the address and task
links. `useRecordCompany` adds a resolved record's company when absent. Withhold the record and
form if an explicit company conflicts. `useBlocker` protects edits on company changes, including
Back and Forward. Bind confirmation to the account and location. Held Ledger or member work
blocks the change.

### Sign-up routes

`SIGNUP_PATHS` and its derived `SIGNUP_STEPS` in `dashboard/src/utils/paths.ts` supply the step map.
`SignupRoute` admits signed-out and unfinished accounts, forwarding completed accounts to the
pending invitation or their dashboard. `/signup` shows account creation or `useSignupRestart`.
Verified users skip email confirmation on Back. `PublicOnlyRoute` sends a signed-in visitor
from sign-in to `/`.

On both clients `useEmailVerification` reuses only an in-memory password for the matching email.
Ask again when absent. `useSignupUserProfile` patches `fullName` alone, preserving the address.
Await explicit authentication refresh after sign-in, verification and completion. Completion
also waits for a fresh profile. A failed refresh leaves Review open with a retry
([company signup](../business/companies.md#company-signup)). Web auth pages share
`dashboard/src/components/auth/`, `useTabTitle` and the signup steps' `ErrorState`.

## The signed-in frame

`dashboard/src/components/Layout.tsx` shows the sidebar or phone bar and bell only after
`useSignupFinished`. Wait for `InSignedInFrame` before rendering guarded content, even when
the guard resolves first. The not-found page also waits, then links to the appropriate landing,
signup or sign-in page. The public layout keeps its footer and `AuthLayoutAction` so signed-in
users can leave during signup. See [navigation](frontend-ux.md#navigation).

## Client sessions and caches

Browser downloads use `dashboard/src/utils/saveFile.ts`: it takes a blob, or the downloaded bytes
with their type, clicks one temporary link, removes that link and revokes the object URL after 60
seconds. Each caller keeps its own filename, MIME type and authority checks. The shared output hooks
and the award record hook (`useAwardRecord`, which owns its event queries and document download)
deliver their file through a `FileDelivery` each client supplies (`downloadedFile` in
`packages/shared/src/utils/downloads.ts` reads the response): the web's `BROWSER_FILES` saves it, and
the app's `SHARE_SHEET_FILES` asks for the bytes and shares them
([document view copies](mobile.md#document-view-copies)).

See [authentication](security.md#authentication-and-sessions) for the session protocol.
`useAuth` owns `AUTH_QUERY_KEY`. A negative verification or 401 signs the visitor out.
Retry other failures once, then show `SessionUnavailable` with a retry at the same address.
A paused check still counts as fetching. Keep protected content hidden while rechecking a
cached negative and public form consumers mounted to avoid remount loops. `useUserPreferences`
waits for authentication and hides cached preferences when it is lost. A missing profile shows
`AccountUnavailable`. A failed profile refresh can retain the frame with the last confirmed
profile while affected sections show errors and suspend saves.

On web, sign-in and email verification remove all queries except the authentication root,
then await an exact authentication refetch. Sign-out and account deletion invalidate authentication
before clearing the cache (`dashboard/src/utils/session.ts`). Mobile clears on Sign in focus,
sign-out and deletion and adds a [session epoch](mobile.md#session-scope).

## Automatic data freshness

Read on entry and on company, class or record changes. Invalidate the narrowest affected
keys after a change. Reuse TanStack Query timings. Reserve full cache resets for session
changes. Web page data has no routine Refresh, idle polling or focus/reconnect refresh.
Changes by others appear on re-entry or reload. Web authentication and preferences still
recheck identity on focus and reconnect. Mobile disables focus revalidation and wires no
online manager. Token renewal and bounded checks of running uploads are separate. Stop
status checks on completion or close. A status read must never repeat a write or upload.

- Wait for settled identity, company, association, appointment and source checks. Withhold
  private records, totals and actions on failed or inconsistent reads. Recheck authority on
  the server. Do not mount unrelated reads behind an overview.
- Preserve drafts and [original requests](#recovering-a-submitted-company-request) through
  same-scope checks, hiding private fields and header actions. A changed account or company
  discards its drafts. During a recheck, keep each share issue’s form element mounted,
  empty and hidden. The leave warning tracks edits by form element. Shareholders keeps
  Add person mounted. Certificates retains unapplied
  filters through paused or failed checks, resetting them on scope or access-mode changes.
  Source changes retire previews.
- Ledger waits for appointments before declaring an empty company unavailable.
  `useIssueEntryRead` waits for account, class and appointment reads. `ClassAwards` defers
  stale entry reads during editing or recovery.
- Use bounded retries and [visible failures](frontend-ux.md#loading-empty-and-error-states).
  Reject cancelled Axios requests unchanged without logging them as failures. Never suppress
  genuine network, server or authority errors.

## Lists, figures and currency

Follow [list and paging conventions](frontend-ux.md#lists-search-filters-and-paging).
`readEveryPage` in `packages/shared/src/utils/pagination.ts` starts at page 1, follows
`next` by number in order and fails the whole read on an error or a link that does not
advance. Incremental lists check `assertNextPageAdvances`. Keep known rows on later-page
failure with an incomplete warning (`useLaterPages`). A failed refresh hides stale rows
and actions. Distinguish a delivery failure from an unavailable stored document.

Keep decimal strings exact. Use `wholeShares` and the [shared formatters](frontend-ux.md#dates-numbers-and-identifiers).
Mark unsafe legacy counts unavailable. Only normalised drawing coordinates use JavaScript numbers.

`useCompanyOwnership` reads one company's aggregates, then server-paged holders for the
selected class in largest-first order. Bind details to the overview's register sequence,
rereading it if the sequence changed. Reuse the owner-scoped holdings key family. Avoid
fetching every holder to draw the overview. Withhold totals and ring for unopened classes
and the overview itself for inconsistent reads.

`useOwnershipMember` reads only the selected association. Optional shared aggregates come
from that read, never a holder endpoint. Exclude other holders' identities and private records.
Clear the view during revalidation, scope changes or failures and remove shared figures when
sharing ends. See [member visibility](../business/member-records.md#what-a-member-can-read).

Lazy-load only the Apache ECharts pie chart and SVG renderer for the visible desktop ring.
Keep other charts on their existing SVG implementation. Use the [ownership display rules](frontend-ux.md#ownership)
for scales, interaction and fallback.

## Recovering a submitted company request

Any company-run request (register command, award, vesting event, grant, external allotment or issue
decision) may reach the server though its reply is lost. Forms recover the same way, so an uncertain
reply never becomes a second effect:

- A form keeps its original command, operation identifier, appointment and, for a decision, its
  preview and decision key after an interrupted response or a failed refresh. Its inputs and company
  context stay held until that command is recovered.
- A successful write followed by a failed refresh never causes another upload or submission; a form
  that takes an upload keeps its retry key and confirmed receipt.
- A form reuses its operation only for an identical request and takes a new one after a conflict.
- A failed read, a refresh or a lost company appointment removes private fields, record contents,
  evidence actions and decision controls without discarding the unfinished command.
- Once current read access is confirmed again, recovery first looks up the exact original outcome,
  then resends the original request with its original appointment; it never prepares a new one, so
  it works after preparation authority has ended.
- If the original is absent, its unchanged request receives a definite refusal and a second current
  scoped read still finds it absent, the form releases its hold with a not-recorded message so it
  can be closed and reopened under current authority. A network failure or an unavailable read keeps
  the original request.
- Recovery lasts while the page stays open; leaving discards the local form. A refusal shows the
  server's words; a refusal as not found shows that the appointment has gone, and the form gives way
  to the read-only note.

The server side, including how identical and changed retries are answered, is the
[company workflow API](backend.md#company-workflow-api).

## The shared register client layer

Keep API operations, request and receipt validation, decision families and refusal copy in
`packages/shared`. Validate every proposal field against its command (`isPreparedRegisterImport`
and its siblings) and each one-step edit against its receipt (`isRegisterParticularsEditReceipt`).

- **Reads.** Pass the original owner guard through `useRegisterClasses` and `useRegisters`.
  Check it before and after each request and pass it as `ledovaSubmissionGuard`. Web uses
  `dashboard/src/pages/company/shared/ownerGuard.ts`. Reject foreign companies or classes,
  unexpected entries, unreadable holdings and fractional movements. Load entries newest first,
  deduplicate repeated rows and mark references to unread pages as pending.
- **Decisions.** `useRegisterDecision` previews the exact effect and unmet requirements using
  `REGISTER_*_DECISIONS`. Bind confirmation and retry key to the same preview and appointment.
  Collect rejection reasons. If a refresh withdraws a step, explain it and disable confirmation.
  Investor issue and transfer approvals each send one combined command. Preserve the distinct
  [grant permissions](../business/issuing-shares.md#non-paid-grants). Never implement a combined
  decision as two client calls.
- **Classes.** `useShareClass` reads a class and holders. `useClassDetails` pins class,
  company and `updatedAt` for edit or deletion. Use the server's independent eligibility and
  refusal fields. Preserve the editor through checks. Invalidate class and ownership reads
  after confirmation without refetching a deleted class. Refresh eligibility after setup decisions.
- **Setup.** `useImportPreparation` owns steps and saved-review retirement. A form's own save
  or retirement must retain its instance and step. A different selected record gets a new form.
  Metadata, rights and opening confirmation are separate commands. Keep the rights editor outside
  the opening HTML form. `useClassRights` owns reads, history, editing and downloads.
  `useClassRightsWriter` validates uploads, keys and receipts. `useNewClassRights` binds class
  creation and recovery to that writer with injected UUID and session policies. Require current
  administration to save rights. Skipping the step creates no revision.
- **Class deletion.** `useClassDeletion` pins eligible reviewed targets, versions and protected
  rows with reasons. Send commands only for the eligible targets. Preserve partial successes,
  pausing on uncertainty for original-result checking or explicit retry. Keep the operation held
  through close until the current class list and exact holder set refresh, even if nothing was
  removed. Mark old holdings stale without refetching removed classes. If refresh fails, keep the
  result for another close attempt without resending deletions.
- **People.** `useCompanyPeople` reads the directory even before a first class. `usePeople`
  handles existing classes. Validate with `isRegisterImportMembers` and send stored member IDs
  through `personRequest`, including award recipients without shares. `useShareholder` requires
  current classes and holders. It checks settled appointments and `hasCurrentRegisterReadAuthority`
  for particulars, history and awards, hides editing for `followsProfile` and rechecks the current
  appointment in `guardEdit`. `useParticularsEdit` sends the original name and address as `expected`.
- **Attachments.** Setup and the person's page reuse `DocumentAttachments.tsx`. Upload member
  evidence before preparation and keep company source copies at opening scope. `useMemberDocuments`
  lists across classes. Validate company, member and class on responses, bind uploads to the chosen
  class and use retained links with current permissions for [downloads](../business/register.md#shareholder-documents).

See [company decisions](../business/README.md#how-a-company-decision-works) for approval rules and
[request recovery](#recovering-a-submitted-company-request) for interrupted writes.

## Design tokens and themes

`packages/shared/src/constants/ui/design-tokens.ts` is the single source of design tokens.
`buildColors()` turns a palette into the semantic colours the dashboard, the site and mobile all use
(`surface`, `text`, `brand`, `border`, chart and status colours), building both themes with the same
names: `THEMES.paper` (from a private paper palette) and `THEMES.dark`. Components need no per-theme
classes, and every colour must read in both Paper and Dark.

On the web a `-light` colour (`text-brand-light`, `text-error-light`) is text on a surface, while
the bare name and `-mid` (`bg-brand`, `border-brand-mid`, `ring-brand-mid`) are solid fills under
white text, borders and rings; translucent washes and outlines use either. `brand-subtle` is the
text hover and the text on `brand-tint`, and `brand-hover` the fill hover. Mobile uses the same
roles ([mobile theme](mobile.md#theme-and-appearance)).

`make generate-tokens` runs `packages/scripts/generate-css-tokens.mjs` with `tsx` and writes
`dashboard/src/styles/tokens.css` and `site/src/tokens.css` (raw output, prettier-ignored). Their
`@theme` block holds the Paper semantic colours, spacing steps and `lg` and `xl` shadows, from which
Tailwind v4 derives the utilities; web radii, type sizes and font weights are Tailwind's defaults.
A separate `@theme static` block retains the six chart colours selected dynamically by chart code.
The following `:root[data-theme='dark']` block sets `color-scheme: dark` and each colour variable's Dark
value; the generator fails if the themes would emit different variables. The site also uses
`border-border-faint` and `brand-tint`. Never edit either file: `make check`, which CI runs, fails
when they differ from the generator's `--check` output.

The backend's emails cannot use those stylesheets, which are built into the web bundles, and many
mail clients drop linked CSS anyway. The email layout in `backend/shared/templates/email/` and some
of the templates extending it repeat Paper values inline, and nothing checks them, so a change to
the Paper palette updates them by hand.

Before the first paint, a script in `dashboard/index.html` applies Dark (`data-theme="dark"` on `<html>`,
with its `theme-color`) only when `ledova.theme` (`THEME_STORAGE_KEY`) in browser storage is exactly
`dark`; anything else means Paper, the default (`parseTheme`), and the `ledova-theme` key of an
earlier, removed switch is not read. The choice is written only when someone picks a theme and stays
in that browser, not on the account, through reloads and sign-out.

The dashboard's theme switch, the `ThemeToggle` icon in the signed-out and sign-up header and in the
sidebar's account footer at every width (the phone's menu), uses `dashboard/src/hooks/useTheme.ts`. The public site's navbar has its own theme toggle
and `ledova.site.theme` preference, applied before the first paint in `site/index.html`. Only an
exact saved `dark` value enables Dark; Paper is the default, including when storage is unavailable.
The site neither reads nor writes the dashboard's preference, even when both share an origin.
Its screenshot provenance and update procedure are in the
[site guide](../../site/README.md#product-screenshots).

The dashboard stylesheet defines a `dark:` variant that follows `data-theme`, never the operating-system
setting, for theme-specific adjustments: the
active sidebar item's `bg-brand-tint`, and signed-out primary buttons without their green glow. Both
web clients bundle Newsreader for
display text and Instrument Sans for everything else (`@fontsource-variable`).

### Page turn logo

The Ledova mark is an open book with a raised right page. Keep the three paths in the
100-unit drawing at `mobile/assets/logo.svg` aligned with `mobile/src/components/LogoMark.tsx`
and both web clients' `src/components/Logo.tsx`. The public site builds independently. All
three clients use the `logo.cover` and `logo.page` theme colours and keep the Ledova name
as Newsreader text. The mark beside the name is decorative.

Both web clients' `public/icons/logo.svg` files use a simplified 16-unit drawing with a
wider gap for browser tabs. The favicon follows the browser colour scheme independently
of the page theme. The 256px `logo.png` fallback, touch icon and social image use the
launcher artwork. Refresh the icon URLs when replacing cached artwork.

Render the PNGs directly from the vector paths. The three mobile canvases are 1024px square.
Centre the drawing at 68% of the launcher's width, with an ivory cover (`#faf7ef`) and
mint page (`#98d9b8`) on opaque pine (`#205644`). The Android adaptive foreground uses
the same colours in a centred 448px square with a transparent surround. Its pine background
comes from `mobile/app.json`. The splash uses the Paper drawing in a centred 336px square
with transparent margins. Refresh [product screenshots](../../site/README.md#product-screenshots)
that show the mark by capturing the local demo again.

Render the Paper mark at 56px for `backend/shared/static/ledova.png`. The admin uses it
from static files. The HTML email layout references the same image at 28px by content ID.
Both the Django and SendGrid senders attach it inline so opening the message needs no
external logo request. The wordmark stays readable when images are hidden.

## Pages

The table maps routes to their business rules. All signed-in pages have audience `everyone`
except the two representative authority routes (`company`). [Guards](#routes-audiences-and-guards)
and current appointments still apply. Paths beginning with `#` below are views of `/company/ledger`.

| Page | Web addresses |
| --- | --- |
| [Dashboard](../business/README.md#the-app-at-a-glance) | `/home`, `/company/dashboard`, `/member-records` |
| [Ledger and Activity](../business/register.md#the-register-page) | `/company/ledger`, `#activity`, `#corrections` |
| [Share class and setup](../business/register.md#the-share-class-page) | `/company/ledger/:uuid`, `/company/ledger/setup`, `/company/ledger/:uuid/import` |
| [Issue shares](../business/issuing-shares.md#ways-to-issue-shares) and [transfers](../business/register.md#non-paid-transfers-between-members) | `#issue`, `#transfer`, `/company/ledger/:uuid/transfer` |
| [Shareholders](../business/register.md#a-shareholders-page) | `#shareholders`, `/company/ledger/members/:member` and its `/particulars` child |
| [Employee awards](../business/issuing-shares.md#employee-awards-and-vesting) | `#awards`, `/company/ledger/:uuid/awards/:award` |
| [Member access](../business/member-records.md#member-access) | `#member-access`, `/member-invitation` (also reachable before sign-in) |
| [Certificates and reports](../business/member-records.md#outputs-at-a-glance) | `/documents/certificates`, `#inspection-copies`, `#company-pack` |
| [Profile and Settings](../business/participants.md#profile-and-settings) | `/settings#profile` (default), `/settings#account`, `/settings#data` |
| [Team](../business/companies.md#team-invitations-and-appointments) | `/company/team`, `/company/team#accept` |
| [Representative authority](../business/companies.md#representative-authority-requests) | `/company/authority`, `/company/authority/requests/:uuid` |

Preserve company, class and navigation state when redirecting Dashboard `#documents` or
Ledger `#certificates` and `#documents` to Certificates. Map `#history` to `#corrections` and
`#ledger-exports` to inspection copies. `/user-profile`, `/company` and unknown Settings hashes
open Profile.

### Page mechanics

- **Dashboard.** `pages/home/OwnershipBrowser.tsx` uses `useOwnershipCompanies` to merge
  companies, appointments and member associations without downloading registers. A matching
  name confers no personal position. Keep company, class and holder page in the address
  ([ownership queries](#lists-figures-and-currency)).
- **Ledger.** `dashboard/src/pages/company/ledger/index.tsx` switches views by hash. Keep
  class decision, people and member controllers mounted. Render private content only in a
  visible view with settled reads and current authority. `LedgerNavigation` publishes held
  work by task, class and record, including `shareholderView` for people and member actions.
  Pin company, class and task until resolved. Disable conflicting choices while keeping a
  route back to the original action. Use `registerPlace` to focus a class or record and its
  outcome. Consume selection once per `location.key`. Scope `issueMember`, `issueAward`,
  `fromMember`, `toMember`, `openingMember`, `inviteMember` and `registerRecord` to that target.
- **Activity.** `useRegisterActivity` validates company and class on proposals and particulars
  and sorts by preparation time without reading holdings. Dashboard and **Needs attention**
  read pending proposals and check current approval and recording authority. Invalidate only
  the selected task list, then reread under its own checks. A requested issue takes precedence
  over an unfinished preparation. Keep **Resume preparation** and respect held recovery.
- **Class and award pages.** `ledger/detail/` owns setup, rights and class details. Preserve
  explicit import or correction context. Ordinary selection never starts a replacement opening.
  `ClassAwards` lists all classes unless filtered and locks the chosen class during preparation
  and recovery. `ledger/award/` owns vesting and entitlement changes and publishes held work.
  Reuse `RecordShell`, `DecisionTrail`, `PreparationShell` and `useSubmissionOwner`
  where applicable. Keep specialised task guards with their pages.
- **Outputs.** `useCompanyCertificates` and `useClassCertificate` use `useClassRegister`
  for register readers. Member-only history uses just the selected association. Never load the
  full register for a member. Ledger's `documentTask` isolates inspection and pack forms.
  Use `useClassInspectionCopy` for a class and `useCompanyPackAuthority` and `useCompanyPack`
  for a company. Retire previews on source or scope changes.
- **Account and access.** `useCompanyTeam` owns appointment, team and invitation keys and
  revocation. Account uses `ownOnly`. Refresh shared appointments after revocations, refused
  previews and decisions, and refresh register sources on imports. `useAuthorityRequests` and
  `useAuthorityRequestForm` inject client file handling. Keep personal and company editors
  separate, sending only changed company fields. Clear account data on confirmed deletion.

See [frontend UX standards](frontend-ux.md), [mobile](mobile.md) and [testing](testing.md).
