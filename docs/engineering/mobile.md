# Mobile

[Engineering](README.md) · [Documentation](../README.md)

Use a Ledova native build. Expo Go lacks the app's networking overrides.
See [mobile releases](mobile-releases.md) for builds, probes and device checks,
[frontend UX standards](frontend-ux.md) for shared screen behaviour and
[business processes](../business/README.md) for permissions and workflows.

- [Architecture](#architecture) and [navigation](#navigation)
- [Theme and appearance](#theme-and-appearance)
- [Session scope](#session-scope), [native transport](#native-transport) and [secret storage](#secret-storage)
- [Native dependencies and randomness](#native-dependencies-and-randomness) and [document view copies](#document-view-copies)

## Architecture

Native projects are generated at prebuild
([toolchain](mobile-releases.md#toolchain-and-generated-projects)). The app maps onto the
[frontend layers](frontend.md#frontend-layers) and their
[dependency direction and placement](frontend.md#dependency-direction-and-placement) under its own
folder names, with relative imports and no path aliases:

| `mobile/src/`         | Dashboard counterpart   | Owns                                                                          |
| --------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| `navigation/`         | `routes/` and the frame | The root stack, the sign-up gate and the signed-in frame                      |
| `screens/<area>/`     | `pages/`                | An area's screens with their hooks and helpers                                |
| `components/`         | `components/`           | `Page`, `Ledger` and groups such as `modal/` and `register/`                  |
| `hooks/`, `contexts/` | `hooks/`                | App-wide hooks; the app-lock, theme and member records contexts               |
| `services/`           | `services/`             | `apiClient`, the session scope, token storage, document copies, notifications |
| `config/`             |                         | Network policy and public links                                               |

The form kit (`Field`, `Checkbox`, `Choices` and the file picker's `FileField`) is
`components/Field.tsx`, beside `Input.tsx`, with its styles and picked-file hook
(`usePickedDocument.ts`) in `hooks/`; shared register document UI lives in `components/register`;
the award chart that Dashboard and an award's page share is `components/AwardStatus.tsx`, and the
searchable list that a person or a shareholder is chosen from is `components/SearchSelect.tsx`,
which Shareholders' `PersonSelect.tsx` wraps.

Every text field goes through `components/Input.tsx`, and a lint rule keeps React Native's
`TextInput` there. `Input` draws the frame, the text, a leading slot (an icon) and a trailing slot
(`PasswordToggle`), multi-line rows, and the in-app look or the
`filled` sign-in and sign-up card look with its error frame, as on the web. Its frame has a minimum
height, never a fixed one: iOS confines the text being edited to the input's own box, so a fixed
height with vertical padding cuts off letters such as "g" while the keyboard is up. `Field`
(`components/Field.tsx`) adds the label, hint and error and passes input props through, and
`useControlFrame()` gives selects the same frame. When the focused Profile address grows on iOS,
`PageScroll` moves the page just enough to keep the field above the keyboard.
A `Field` with `date` takes
digits only, on a number pad, and adds the dashes itself (`YYYY-MM-DD`, ten characters at most), so
a typed date can't hold letters or symbols; the web uses the browser's date control.

Production screens import no other area's internals. Keep API operations, contract checks,
query keys, register forms and decision logic in the [shared client layer](frontend.md#the-shared-register-client-layer).
Pass the native session to shared reads and requests. The app supplies storage, transport,
operation keys, file pickers, delivery and navigation after a result.

### Shared package resolution

The app imports `@ledova/shared` from source, like the dashboard
([clients and the shared package](frontend.md#clients-and-the-shared-package)), and supplies one
copy of each peer, `react` and `@tanstack/react-query`: `mobile/metro.config.js` resolves both as if
imported from `mobile/index.ts`, `mobile/jest.config.js` maps them to the mobile app’s `node_modules` directory, and
`mobile/scripts/shared-peer-resolution.mjs`, the last step of `check-resolution.mjs`, fails if real
Metro resolutions from `App.tsx` and from a shared hook disagree. Run
`npm --prefix mobile run check:resolution` after dependency changes. It also checks the installed
React and React Native versions against the SDK and verifies renderer peer dependencies with npm.
`make check` runs it too. With both workspaces installed, Expo Doctor follows the shared source
link to the dashboard's separate React installation. Check the actual Metro paths and both
platform bundles before treating a duplicate report as a workspace-only finding.

### Navigation

`mobile/src/navigation/AppNavigator.tsx` starts at Sign in. Even with stored credentials,
require typed or biometric sign-in. Focusing Sign in clears the query cache. `AuthTopBar`
keeps Sign out available during authenticated signup. The dashboard's route guards do not run here.

`SignupCompletionGate` resumes an unfinished account at Account type, or Company details for a
company account with a multi-word name. A failed session check returns to Sign in. If signup
progress cannot be established, show the retry. Keep an open stack mounted through same-account
rechecks, including a failed profile refresh with a confirmed completed profile.
For [company signup](../business/companies.md#company-signup), `useSignupCompanyRegistration`,
`useSignupReview` and `useSignupCompanyAuthority` reuse saved details and retain authority and
Terms outcomes across interrupted replies. Confirm the current administrator appointment before
finishing.

#### The signed-in stack

`SignedInNavigator.tsx` declares `SignedInStackParamList` and the parent fallbacks for one stack.
`Page` supplies title, action and `held` through `FrameOptions`. Use the
[shared navigation groups](frontend-ux.md#navigation) in `AppMenu`. The 208-point menu closes on
loss of focus. Menu destinations replace the stack above Dashboard. Paired views replace each
other. Contextual screens open over their list, preserving its search, filters and page.

The top-bar arrow pops the stack like Android Back and the iOS swipe. Only an empty history
uses the named parent, with `keepParams` when it needs the record. An unresolved transfer hides
the arrow and locks Cancel. `FilterPopover` and `NotificationsPanel` share `AnchoredPanel`.
Keep panels 16 points inside the safe area on both sides. Opening a `SelectField` dismisses the
keyboard so options remain reachable. Use 16-point page margins, gaps, card padding and corners
under the 20-point title.

| Area in `mobile/src/screens/` | Screen responsibilities |
| --- | --- |
| `holdings/` | Dashboard owns the selected class and holder page. Invitation previews a pasted link or code and accepts only on explicit action. |
| `ledger/` | Ledger, Activity, share class and setup, issue, transfer and correction tasks. |
| `shareholders/` | People, particulars, shareholder documents, member access, employee scheme and individual awards. |
| `documents/` | Certificates, Inspection copies and Company pack. Keep member history separate from register-reader queries. |
| `settings/` | Profile, Account, Data and privacy, Team and representative authority. Account owns the device security switches. Terms renewal is web-only. |

`MemberRecordsProvider` wraps the stack. It holds the directory, selected company, member records
and the original code for an uncertain invitation acceptance, so leaving Invitation keeps its retry.
Only the focused page selects a member record and class. Remember the company per account in
AsyncStorage (`ledova.company.<user>.<account>`). An explicit target must resolve under current
access. **View my records** opens the association matching the accepted invitation’s company
and member. A vesting notification opens the exact award on Dashboard, even before any shares
are issued. Dashboard and Ledger use `hooks/useRecordFocus.ts` to scroll to the requested record.
An issue opens Certificates for the class. Show unavailable access when the association or
requested award has gone. Unsupported historical notices open nothing.

Check route parameters against the selected company and class before using a preselected person,
award or record. `RegisterSetup` and `ShareClass` use the same `ShareClassScreen.tsx` and
`ClassSetup.tsx` for creation, resumed reviews and explicit opening corrections. Preserve the
server-validated identity choice on reopening. Treat missing choices as ambiguous. Keep the
form mounted through the save into Review. A jump waits for the saved review or opens the invalid
step. Show **Confirming…** through recording and return to Dashboard. Offer **Recover confirmation**
only for an uncertain result. Cancelling setup returns to its opener, including Shareholders.

Issue, transfer and correction reviews replace the records in place. Keep the selected class
fixed during preparation, review and recovery. Transfer preparation has its own screen and
returns to the class's transfers. A particulars edit returns to its shareholder. When selecting
classes for deletion, **Select** changes whole rows into checkboxes. Cancelling review keeps the
selection and cancelling selection restores links. Count protected rows in the selection but
exclude them from the removal count and commands.

#### Access, drafts and pending requests

`useCompanyPageScope` and `RegisterAccess` distinguish checking from denied access. Show a notice
only after the check settles. Keep account-wide invitation acceptance independent of company access.
Team can open directly in acceptance mode and retains the receipt while the first company loads.
Fetch company details or team appointments only with current administration access.

`mobile/src/hooks/useRetainedScope.ts` keeps a confirmed company or record through a same-account
access recheck or failure. `Page` hides private content and its accessibility tree behind the
access state. Losing access keeps the form hidden. Changing account, session epoch, explicit
company selection or record discards it. Keep appointment queries account-bound so checks can
recover. `useCompanyRegisters` retains a snapshot only within the confirmed owner and company.
Private reads and actions still require live source readiness. Key inspection and pack forms
by source identity so transient checks preserve drafts and stale previews cannot be used.

On screens with pull to refresh, defer conflicting reads during editing or recovery. Dashboard
refreshes member records and, outside the member-only view, the directory and permitted register.
Adding a person checks appointments directly to avoid suspending the directory. Selecting an
attachment locks its share class.

Use `usePreventRemove` where the screen owns a pending request. Block the back gesture, arrow and
menu while the request is in flight or awaiting its original retry. Opening a form or confirmation
alone does not hold the screen. Keep the original company, person, class, appointment and operation
key through [recovery](frontend.md#recovering-a-submitted-company-request). Navigate after a save
only when the request settles.

Use the shared `LeaveWarning` for edited personal details, share issues and transfers. Cancelling
the warning keeps the draft. Leave resumes the requested navigation. Step changes, searches and choosing an issue type
alone need no warning. Cancelling an issue closes it directly. Transfer Cancel leaves the page,
so it checks for edits like the header arrow and swipe. Pending requests keep their removal block.
Show transfer retry guidance only after an uncertain result.

Decision and opening-record retries block removal only while their record is visible. With the
review closed or form hidden, only an in-flight request blocks removal and leaving loses that retry.
A held request may keep a screen open through repeated network failures. **Choose company on
Dashboard** reports when this or an earlier screen prevents navigation. The app cannot block
backgrounding or termination.

## Theme and appearance

The app has the web's Paper and Dark looks from the same tokens
([design tokens and themes](frontend.md#design-tokens-and-themes)). `ThemeProvider`
(`mobile/src/contexts/ThemeContext.tsx`) reads `ledova.theme` from AsyncStorage once, through
`parseTheme`, rendering nothing until the read settles so the first frame has the stored look; a
missing, unknown or unreadable value, or a read pending after two seconds, means Paper, and an older
build's `ledova-theme` key is ignored. `useAppTheme()` returns one precomputed theme object per look
(`mode`, semantic colours, spacing, radius, type, layout and icon scales, font families),
`useThemedStyles` builds style sheets from it, and `useThemeChoice()` gives the Dark theme switch, in
the menu and in the sign-in and sign-up top bar, the mode and a setter. The choice is written only
when picked and stays on the device, not the account, through sign-out and restarts. One extra spacing step, `smd` (12), matches the
web's 12px.

Roles match the web: brand text, icons, spinners and pull-to-refresh tints on a surface use
`brand.light` (`interactive.active` equals it); fills under white text, selection borders and washes
use `brand.default` or `brand.mid` (`interactive.defaultSubtle`); error text uses
`status.error.text`, not the `error.default` fill.

With `userInterfaceStyle` `automatic` in `mobile/app.json`, the provider sets React Native's colour
scheme and the root view's background (the page ground) when the look is first known, before the
screens mount, and on every change, so alerts, switches and, on iOS, the keyboard and share sheet
follow the in-app choice; the generated-project checks verify the Android `automatic`
resource and both iOS `Automatic` settings. The app sets dark status bar icons on Paper and
light icons on Dark. The native stack also sets the style because iOS asks the active view
controller for it when changing themes or resuming. Navigation uses React Navigation's light or
dark theme with the token colours. The app-lock screen
draws the logo mark in `text.primary` and `brand.light`. Before JavaScript runs everything is Paper (splash
screen, Android adaptive-icon background, iOS dark launch status bar), and Android's navigation bar
buttons keep the launch style from the device setting.

Newsreader and Instrument Sans are bundled under `mobile/assets/fonts` and loaded by `AppFonts`
(`mobile/src/components/AppFonts.tsx`) behind a finite loading, error and retry gate.

## Session scope

`mobile/src/services/sessionScope.ts` keeps a session epoch: a fresh sign-in, biometric entry from
an absent session and sign-out advance it; token rotation keeps it, and conditional retirement from
an obsolete refresh does not invalidate a newer session. Work that must not outlive its session
passes the epoch captured at its start to the API client as `ledovaSessionEpoch`, optionally with a
`ledovaSubmissionGuard`; the request interceptor (`mobile/src/services/apiClient.ts`) checks both
before and after reading the stored access token, and refresh and replay check again. Credential
lookup, token refresh and late UI callbacks therefore cannot carry a result into a replacement
session, nor an old upload acquire a newer sign-in's credentials. Document copies and
drafts are bound to the account, company and session they opened under; a change of any retires a
pending document action.

## Native transport

Settings are in [client variables](../operations/configuration.md#clients); the app uses the bearer
transport ([authentication](security.md#authentication-and-sessions)).

Release builds require HTTPS for API requests. The shared URL
policy (`mobile/src/config/networkPolicy.ts`), which Axios absolute URLs and `baseURL` overrides
also pass, refuses credentials embedded in URLs, fragments, malformed URLs and any bearer
destination outside `EXPO_PUBLIC_API_URL`'s origin. With no stored session, an existing
Authorization header is removed before dispatch.

Native Debug allows exact `localhost`, `127.0.0.1`, `::1` and `10.0.2.2` hosts, on any port. For a
physical development device, set `EXPO_PUBLIC_DEV_API_HOST` to one private LAN IPv4 and the API and
site URLs to that host before prebuild. A changed allowance needs regeneration and a rebuild, and a
Release build made from a Debug-configured prebuild still denies cleartext.

Android has separate main and Debug network security resources; iOS has separate Release and Debug
plists and a compile-time HTTP guard, numeric IP addresses included, in its request handler
(`LedovaHTTPRequestHandler`, installed by `mobile/plugins/withMobileSecurity.cjs`), since ATS alone
misses some local or numeric destinations on supported older Apple systems
([Android network security](https://developer.android.com/privacy-and-security/security-config),
[Apple ATS](https://developer.apple.com/library/archive/documentation/General/Reference/InfoPlistKeyReference/Articles/CocoaKeys.html)).

The API must serve requests directly: Android's React Native OkHttp client and an iOS subclass of
React Native's HTTP handler (registered through the new-architecture protocol provider) refuse
redirects, including 307 and 308 that could forward sign-in or refresh bodies; TLS validation,
cancellation and progress stay inherited.

## Secret storage

Access and refresh tokens share one `session.tokens.v2` SecureStore item
(`mobile/src/services/tokenStorage.ts`) with `WHEN_UNLOCKED_THIS_DEVICE_ONLY` and no biometric
requirement. A healthy complete legacy pair migrates only after the replacement reads back and
removal of both originals is verified; an incomplete or failed migration exposes no credentials. A
serial queue orders session and biometric mutations, and a refresh response can update or retire
only the generation and refresh identity captured before its request, so a late one cannot recreate
a signed-out session or replace a newer sign-in.

Sign-out persists a non-secret retirement marker, removes the pair and verifies its absence without
an authentication prompt. A pair that native deletion silently leaves keeps reads refused after a
restart and makes sign-out report failure; an unwritable marker refuses reads in the running process
only, since durable retirement needs writable storage. A failed sign-out still clears cached account
data and returns to sign-in with a fixed-text warning, not the storage error; a server-accepted
account deletion is not reported as failed. Only a deliberate successful sign-in activates a new
pair.

Biometric sign-in stays optional, and its ready marker is retired and verified without prompting.
On iOS, SecureStore reports Keychain deletion errors. Sign-out does not prompt to read
the separately gated copy back. The retired marker refuses its reads. The biometric read
applies the retirement marker and the in-process refusal before prompting, so a sign-out whose
retirement fails part-way cannot hand back the gated copy in that process, or after a restart once
the marker was written.

Earlier builds kept wallet seeds under their own gated SecureStore keys, and order and settlement
recovery records (identifiers only, no keys or signatures) in AsyncStorage; this app neither reads
nor deletes them.

Android keeps SecureStore's exclusions in the legacy backup XML and the Android 12+ cloud and
device-transfer rules, with non-secret preference backups still enabled. iOS device-only
accessibility keeps the selected secrets off other devices but does not stop backups of the app
container. SecureStore can survive an iOS uninstall and reinstall, and biometric enrolment or
passcode changes can invalidate gated items
([Expo SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/),
[Android backup rules](https://developer.android.com/identity/data/autobackup)).

## Native dependencies and randomness

Operation keys come from Expo Crypto's native `randomUUID`, and nothing falls back to `Math.random`.
The app sets up no Node globals or shims. The native probe imports `buffer` to decode its
synthetic download fixture. The resolution check verifies that the app's own imports reach
declared runtime dependencies. Metro resolves transitive imports when bundling the app.

Make release builds from a [fresh prebuild](mobile-releases.md#building-from-a-clean-checkout).

All forms pick evidence and supporting files with `FileField` and `expo-file-system`'s
`File.pickFileAsync`. Cancelling a pick preserves the previous selection. On iOS it hands
over a copy in the temporary folder's `-Inbox` folder. Each form owns its selected file value.
Hiding or remounting a field keeps the file and its name. Replaced, refused and late picks are
discarded. Accepted copies stay in the session registry until the session changes or the next
app start. On Android the picker returns the chosen document itself, named from its address.
Ledova never deletes that original. As on the web,
a file whose name ends in a PDF, PNG or JPEG extension that doesn't match its type is refused. Any
other name, with no extension, as Android's names from an address usually are, or ending in something
else, such as `Payslip 04.11.2026`, becomes `document` with its type's extension from the shared
`UPLOAD_TYPES` (`uploadType` reads the extension).

Each app start and session change delete app-owned upload copies, including ones an earlier build's
picker left behind (`sweepEarlierUploadCopies` in
`mobile/src/services/documentCopies.ts`): the picker's UUID-named files in the cache's
`DocumentPicker` folder, the old `ledova-upload-copies-v1` copies and, on iOS, the files in the
temporary folder's `-Inbox` folders, which also clears any evidence copy left there. It deletes only
files inside the app's own cache or, on iOS, temporary folder, and needs only `expo-file-system`. The
cleanup also covers a process that stopped before its session cleanup ran.

## Document view copies

`shareDocumentCopy` in `mobile/src/services/documentCopies.ts` hands an app-owned copy in
`ledova-document-views-v1` to the share sheet. This includes the
[JSON account export](records.md#account-data-export) and representative evidence.
Shared [download hooks](frontend.md#client-sessions-and-caches) pass output and evidence bytes
through `SHARE_SHEET_FILES` under the generated or retained filename. Check the response
content type because React Native's Android blobs carry none.

The app writes the bytes synchronously after the session check, before handing over the URI.
`shareFile` supplies the MIME type on Android. On iOS the share sheet infers it from the file
URL, avoiding a second staged copy when a MIME type suggests a different extension. The account
export keeps its dialog open until the sheet closes. Cancelling a follow-up action on iOS
settles the share promise too. Dismissal does not establish that a recipient saved the file.

A view is bound to the session current when tapped: its download carries that epoch
([session scope](#session-scope)), and a session change before the write stops it without an alert.
One view per session downloads and writes at a time, and an obsolete download never holds a
successor session's view. Each new view, and session retirement, first empties the directory, even
with a download pending, so the last document stays until the next view or sign-out, and a receiving
app still reading it then loses access. The guard ends before
the share sheet opens because neither platform tells the app when a receiver has finished
reading. Copies earlier builds wrote to the cache root are not found.

Next: [mobile releases](mobile-releases.md), [frontend](frontend.md) and
[authentication](security.md#authentication-and-sessions).
