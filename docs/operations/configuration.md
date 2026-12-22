# Configuration

[Operations](README.md) · [Documentation](../README.md)

Software environment variables, PostgreSQL roles, provider inputs and local development settings.
Use only synthetic data and keep credentials server-side. Hosted configuration and release
procedures belong in private [Ledova/infra](https://github.com/Ledova/infra).

- [Environment files](#environment-files)
- [Django core and Redis](#django-core-and-redis)
- [Sessions and cookies](#sessions-and-cookies)
- [Database](#database)
- [Row-level security roles](#row-level-security-roles)
- [Storage, uploads and retention](#storage-uploads-and-retention)
- [Email](#email)
- [Push notifications](#push-notifications)
- [Clients](#clients)
- [Process variables](#process-variables)

## Environment files

`make init-local` (`python3 scripts/init-local-env.py`) copies the backend, dashboard, site and
mobile `.env.example` templates to owner-only (0600), gitignored `.env` files, fills `SECRET_KEY`
and `POSTGRES_PASSWORD` with generated secrets and never overwrites an existing file. `make dev-up`
first runs it with `--check`, which refuses to start when a file is missing or either secret is
blank. Backend variables are read in `backend/ledova_backend/settings/` unless a row says
otherwise.

`DEBUG` and `COOKIE_SECURE` accept `true` or `false` in any case and with surrounding spaces;
anything else raises `ImproperlyConfigured` at startup.

In the local stack, `docker-compose.yml` gives `migrate`, `backend` and `worker` one
`x-backend-environment` anchor: `POSTGRES_HOST=postgres`,
`REDIS_URL=redis://redis:6379/0`, `UPLOAD_SCANNER_HOST=clamav`, `STORAGE_BACKEND=local` and
`DEBUG=true`. These `environment:` entries win over the local `.env` file in `backend/`, so an `s3`
storage backend, `DEBUG=false` or a custom `REDIS_URL` in that file is silently ignored inside the
stack. The local `.env` file in `backend/` is still needed: `SECRET_KEY` and `POSTGRES_PASSWORD`
come only from it, and without it `migrate` stops on `KeyError: 'SECRET_KEY'`.

## Django core and Redis

| Variable                      | Default                 | Required                                                                                        |
| ----------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------- |
| `SECRET_KEY`                  | none                    | Yes; startup fails without it                                                                   |
| `DEBUG`                       | `false`                 | No                                                                                              |
| `DJANGO_ALLOWED_HOSTS`        | empty                   | Yes outside local use; comma separated                                                          |
| `DJANGO_CORS_ALLOWED_ORIGINS` | empty                   | Yes; comma separated; must list the dashboard origin                                            |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | empty                   | Yes; comma separated; cookie-authenticated writes from an unlisted origin get `403 CSRF Failed` |
| `OPERATOR_NAME`               | `Ledova operator`       | No; used only when the operator row is created                                                  |
| `REDIS_URL`                   | `redis://redis:6379/0`  | Yes                                                                                             |

`REDIS_URL` is the default cache: it holds the sign-in and upload quotas and the other DRF rate
limits; background work runs on PostgreSQL. Redis is required: without it sign-in answers 503
before checking credentials, uploads answer 503, and the backend and worker containers wait for its
healthcheck. The upload quotas are in
[upload limits](jobs-and-storage.md#upload-limits).

## Sessions and cookies

| Variable                 | Default                 | Required                                                                                                                                       |
| ------------------------ | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `COOKIE_ACCESS_NAME`     | `access`                | No                                                                                                                                             |
| `COOKIE_REFRESH_NAME`    | `refresh`               | No                                                                                                                                             |
| `COOKIE_DOMAIN`          | unset                   | No; also scopes `csrftoken`. Leave it empty for localhost; set the shared parent domain when the dashboard and API are on different subdomains |
| `COOKIE_SECURE`          | the opposite of `DEBUG` | No                                                                                                                                             |
| `ACCESS_TOKEN_LIFETIME`  | `604800` seconds        | No                                                                                                                                             |
| `REFRESH_TOKEN_LIFETIME` | `604800` seconds        | No                                                                                                                                             |
| `COMPANY_APPROVAL_REQUIRED` | `false`                 | No; `true` lets only [approved accounts](#approving-company-accounts) register a company                                                       |

Both token lifetimes are capped at 30 days from the original session start, across refreshes.
Session transport, checks and revocation, and how the per-address sign-in limit (`auth_email`)
counts, are in [authentication and sessions](../engineering/security.md#authentication-and-sessions).

### Approving company accounts

Sign-up is always open. With `COMPANY_APPROVAL_REQUIRED=true`, a person can register a company only
while the operator has approved their account. Everyone else can still finish signing up as an
investor. Someone who has already saved a company keeps it and can finish setting it up, but cannot
add another.

In platform admin, open **User Accounts**, select the person and run **Approve to register a
company**. This sets their status to Active; any other status withdraws the approval. The person
then signs in again and chooses **Company representative**. An account that finished signing up as an
investor cannot switch, so approve a company representative before they choose. Nothing alerts the
operator to new accounts, so check the list, newest first.

### Closing an account that does not belong

Use this when a person turns out to have no connection with the installation. The steps are
actions in **User Accounts**, for one account at a time.

1. **Email a closure notice (14 days)** tells the person when the account closes and how to download
   or delete what they added. It is refused for a staff, approved or blocked account.
2. After 14 days, a superuser runs **Erase account and any company it added**. The next page lists
   what goes, and warns if another company gave the person access. Confirming cannot be undone.

If the person turns out to belong, run **Withdraw a closure notice** and tell them; approving the
account or changing its sign-in email also withdraws it.

To block someone at once, untick **Active** for them in **Custom users**. Unblock them before sending
the notice and keep them unblocked until the erase, so that they can sign in. [What is erased](../engineering/security.md#account-closure-and-export)
is the same as when a person deletes their own account, plus every company they own.

## Database

| Variable            | Default                              | Required                                       |
| ------------------- | ------------------------------------ | ---------------------------------------------- |
| `POSTGRES_HOST`     | none                                 | Yes                                            |
| `POSTGRES_PORT`     | none, so libpq's own default applies | No                                             |
| `POSTGRES_DB`       | none                                 | Yes                                            |
| `POSTGRES_USER`     | none                                 | Yes; the migration role, which owns the tables |
| `POSTGRES_PASSWORD` | none                                 | Yes                                            |
| `POSTGRES_SSLMODE`  | `prefer`                             | No                                             |

Every connection uses a 10-second connect timeout and TCP keepalives. The default (migration) and
operator aliases keep connections for 300 seconds (`CONN_MAX_AGE`). How the aliases are chosen is
in [tenancy](../engineering/security.md#roles-and-principal).

## Row-level security roles

| Variable                   | Default             | Required                                                                                                                   |
| -------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `RLS_APP_DB_USER`          | `ledova_app`        | No                                                                                                                         |
| `RLS_APP_DB_PASSWORD`      | `POSTGRES_PASSWORD` | Outside local trust authentication                                                                                         |
| `RLS_OPERATOR_DB_USER`     | `ledova_operator`   | No                                                                                                                         |
| `RLS_OPERATOR_DB_PASSWORD` | `POSTGRES_PASSWORD` | Outside local trust authentication                                                                                         |
| `RLS_AMBIENT_ALIAS`        | `app`               | Never set it by hand: `manage.py` sets `operator` for every command but `runserver`, and the worker entrypoint sets it too |

`shared/0001_database_guards` creates `ledova_app` and `ledova_operator` when they are absent, with
`LOGIN` and no password, grants them what they need and installs the helpers and a policy on every
tenant table. The migration requires superuser privileges for `ALTER ROLE ... BYPASSRLS`;
`check_rls_roles` refuses roles without the attributes the policies assume.

- The migration never sets role passwords. Local development uses
  `POSTGRES_HOST_AUTH_METHOD=trust`, which `docker-compose.yml` sets on the `postgres` service.
- `initdb` reads `POSTGRES_HOST_AUTH_METHOD` on the first start only. A cluster initialised
  without it authenticates `scram-sha-256` for anything but loopback, and the Compose bridge is not
  loopback, so the passwordless roles are refused there even when a loopback connection succeeds.
  On an existing local development volume, give the roles the password the settings send (both
  fall back to `POSTGRES_PASSWORD`) instead of recreating the database; `manage.py check_rls_roles` prints these
  statements when a connection is refused:

  ```sql
  ALTER ROLE ledova_app      LOGIN PASSWORD '<the POSTGRES_PASSWORD in backend/.env>';
  ALTER ROLE ledova_operator LOGIN PASSWORD '<the POSTGRES_PASSWORD in backend/.env>';
  ```

- Use session-level connection pooling or none
  ([principal](../engineering/security.md#roles-and-principal)): under transaction pooling one
  request can read another user's principal, with no error.
- Run `manage.py check_rls_roles` right after `migrate` and before any command that touches the
  ORM, as the Compose `migrate` service does. On each alias it asserts that the app role lacks
  `BYPASSRLS` and owns no table, the operator role has `BYPASSRLS`, the migration role owns the
  tables and a fresh app connection carries no principal. `manage.py check_rls_catalogue` compares
  the installed policies and helpers with the
  [policy catalogue](../engineering/security.md#policy-catalogue).
- Put the subcommand before `--settings`: `manage.py runserver --settings=x`. With a global option
  first, `manage.py` sets the operator ambient alias and the server refuses to start, reporting
  `RLS_AMBIENT_ALIAS is 'operator'`.

## Storage, uploads and retention

| Variable                       | Default          | Required                                                                                   |
| ------------------------------ | ---------------- | ------------------------------------------------------------------------------------------ |
| `STORAGE_BACKEND`              | `local`          | No; `local`, `s3` or `gcs`, and forced to `local` whenever `DEBUG` is on                   |
| `AWS_STORAGE_BUCKET_NAME`      | none             | Yes when `STORAGE_BACKEND=s3`                                                              |
| `AWS_S3_REGION_NAME`           | `ap-southeast-2` | No                                                                                         |
| `GS_BUCKET_NAME`               | none             | Yes when `STORAGE_BACKEND=gcs`                                                             |
| `FORMER_MEMBER_RETENTION_DAYS` | `2557`           | No; a value below 2557, including `0`, raises `ImproperlyConfigured` and refuses the purge |

Private storage, scanning and the fifteen `UPLOAD_*` limits are in
[jobs and storage](jobs-and-storage.md#upload-limits).

## Email

| Variable             | Default                                             | Required                                                                                                                                       |
| -------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `DEFAULT_FROM_EMAIL` | `noreply@localhost`                                 | No                                                                                                                                             |
| `SENDGRID_API_KEY`   | empty                                               | Yes outside `DEBUG` unless an SMTP server is reachable                                                                                         |
| `SENDGRID_API_URL`   | empty                                               | With `SENDGRID_API_KEY`; an `https` URL, or `http` to a local host, with no credentials, query or fragment                                     |
| `SENDGRID_TIMEOUT`   | `10` seconds                                        | No                                                                                                                                             |
| `DASHBOARD_BASE_URL` | `http://localhost:5173` in `DEBUG`, empty otherwise | Required for member invitation and password-reset emails; a trusted dashboard origin, HTTPS outside local debug use, without credentials, path, query or fragment |

With `SENDGRID_API_KEY` set, mail goes to SendGrid with click tracking turned off for each
message, so a link keeps its `#` fragment (a member invitation or password-reset proof) whatever the account's
click-tracking setting, and an invalid or missing `SENDGRID_API_URL` fails each send and logs the
error. Without a key, mail goes through Django's email backend: the
console backend with `DEBUG=true`, which prints sign-up verification, member invitation and password-reset emails
to the private backend log, and SMTP with Django's defaults otherwise. Local walkthroughs use this
mailbox without sending to external recipients. Keep its invitation and reset links private. Member
invitation and reset links use `DASHBOARD_BASE_URL`, never a client-supplied host. Password recovery
uses the existing worker queue; a successful request queues work rather than confirming delivery.
A provider acceptance
means accepted for sending, not delivered to an inbox.

## Push notifications

Server delivery to Expo is disabled by default. Set `EXPO_PUSH_ENABLED=true` only after
provider handling and the release have been approved; the setting accepts `true` or `false`.
While disabled, notification jobs still save the in-app inbox record and complete with
`push_disabled`, before selecting devices or contacting Expo. Existing device registrations
remain unchanged. Suppressed deliveries are not retried when push is enabled later. Jobs that
have not run yet use the setting when processed, so any future enablement must account for
queued jobs, including draining them while delivery remains disabled.

Push registration needs `extra.eas.projectId` in the Expo configuration (`mobile/app.json`), which
is not set in this repository. On Android, remote push is unavailable in Expo Go from SDK 53 onward
and needs a development or production build
([SDK 58 notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)). The in-app
inbox works without push configuration but needs a running worker
([notifications](../engineering/backend.md#notifications)).

## Clients

Client variables are public build configuration embedded in the bundle, so they must never hold a
secret. `VITE_MARKETING_URL` and `EXPO_PUBLIC_MARKETING_URL` hold the public site's URL.

| File                   | Variables                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `.env` in `dashboard/` | `VITE_API_URL`, `VITE_MARKETING_URL`, `VITE_HOST`, `VITE_PORT`, `VITE_ALLOWED_HOSTS` |
| `.env` in `site/`      | `VITE_LEDOVA_URL`, `VITE_HOST`, `VITE_PORT`, `VITE_ALLOWED_HOSTS`                    |
| `.env` in `mobile/`    | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_DEV_API_HOST`, `EXPO_PUBLIC_MARKETING_URL`       |

The production images never read these files, because the `.dockerignore` files keep every `.env`
out of the build context. Pass the public origins as build arguments instead:
`dashboard/.deployment/Dockerfile.prod` takes `VITE_API_URL` and `VITE_MARKETING_URL`, and
`site/.deployment/Dockerfile.prod` takes `VITE_LEDOVA_URL`, the dashboard origin its Register and
Sign in links open. Each defaults to its local address, so a build without them links to
`localhost`. The [publishing workflow](../engineering/README.md#image-publication) supplies these from non-secret
repository variables and builds the site artifact with `VITE_BASE=/site-assets/`. Mobile Release
builds require HTTPS; the hosts a Debug build may reach, including the
LAN address `EXPO_PUBLIC_DEV_API_HOST` selects, are in
[mobile transport](../engineering/mobile.md#native-transport).

## Process variables

| Variable               | Read by                                                                                    | Default                       |
| ---------------------- | ------------------------------------------------------------------------------------------ | ----------------------------- |
| `PORT`                 | `ledova_backend/worker_entrypoint.py`, for its health endpoint                             | `8080`                        |
| `LEDOVA_DEMO_PASSWORD` | `seed_demo`, when `--password` is not given ([demo data](../getting-started.md#demo-data)) | a generated password, printed |

Next: [jobs and storage](jobs-and-storage.md) or [local setup](../getting-started.md).
