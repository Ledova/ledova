# Getting started

[Documentation](README.md)

Start a synthetic local instance, sign in, load the demo data and fix the common setup failures. It
is for anyone with a new checkout. You need Docker with Compose and Python 3.13; Node and npm are
needed only for client commands on the host. The native toolchain is covered in
[mobile builds](engineering/mobile-releases.md).

- [Start the stack](#start-the-stack)
- [First sign-in](#first-sign-in)
- [Demo data](#demo-data)
- [Stop and clean up](#stop-and-clean-up)
- [Run individual components](#run-individual-components)
- [Troubleshooting](#troubleshooting)

## Start the stack

From the repository root:

```bash
python3 scripts/init-local-env.py
docker compose up --build
```

The initialiser (`make init-local`) creates the owner-only environment files with generated
secrets, without printing them or overwriting existing files
([environment files](operations/configuration.md#environment-files)); `make dev-up` checks them and
runs `docker compose up --build`.

Compose runs the migrations and checks the database roles before it starts the backend and the
worker. ClamAV must finish loading signatures before uploads work
([malware scanning](operations/jobs-and-storage.md#malware-scanning)).

| Surface       | Address                 |
| ------------- | ----------------------- |
| Dashboard     | <http://localhost:5174> |
| Site          | <http://localhost:5173> |
| API and admin | <http://localhost:8000> |

## First sign-in

Signup requires an emailed six-digit code. The local debug stack prints the verification message to
`docker compose logs -f backend`; use the code within ten minutes and five attempts, or request
another. Dashboard cookie-authenticated writes require its origin in `DJANGO_CSRF_TRUSTED_ORIGINS`;
the template includes `http://localhost:5174`.

## Demo data

`make dev-seed` stops the worker, so no periodic job acts on rows the seed is still writing, runs
`docker compose exec backend python manage.py seed_demo`, and starts the worker again, also when
the seed fails. Outside Compose, run `python manage.py seed_demo` from `backend/` after the
migrations and the role check
([row-level security roles](operations/configuration.md#row-level-security-roles)). The command
requires `DEBUG`; `--force` is only for a throwaway database deliberately running without it. It
is never part of the Compose migration chain.

The command requires the configured migration connection to write synthetic historical fixtures;
the app and operator roles keep their normal restrictions.

The password comes from `--password`, `LEDOVA_DEMO_PASSWORD`, or a generated value the command
prints. Every run applies it to every seeded account: the testers, the synthetic staff and the
synthetic people.

Every run refreshes the tester accounts and makes sure the operator record exists. The investor and
founder are `investor@ledova.io` and `founder@ledova.io`; the superuser is
`admin@demo.ledova.test`. The command adopts any existing account at those addresses and resets its
password, active flag and email verification. For the investor and founder it also overwrites the
profile, role and status, and the founder becomes the owner of the active Demo Robotics company,
with an administrator appointment and an `ORD` share class whose register is not yet opened. Check
that nobody uses the two `ledova.io` addresses on an environment before seeding it.

The first run on a database also adds a synthetic population with six months of history. A fixed
random seed generates it, so every fresh database gets the same people and companies, dated
relative to the day of the run. The modules under
[`backend/shared/seeds/synthetic/`](../backend/shared/seeds/synthetic) are the description of
record; the main ones:

| Module                       | What it adds                                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `reference.py`               | The operator's blank identity fields, with an eleven-zero ABN                                                           |
| `staff.py`                   | A compliance officer, an operations officer who can open the operator console, and a deactivated former staff member    |
| `people.py`, `identities.py` | 60 investors unless `--investors` asks for at least 20, in every signup and standing state, with inactive device tokens |
| `companies.py`               | Demo Robotics and two more active companies, and two companies whose signup is not complete                             |

The founder and the investor both have a full profile.

A later run finds the population, adds nothing and says so. Synthetic people use
`@demo.ledova.test` email addresses and made-up addresses; the companies use fictional contact
details and ACNs in the unissued 9xx range with matching ABNs. The seed sends nothing and queues no
job: no email or push notification. To start over, run `make dev-clean`, then `make dev-up` and
`make dev-seed`; a run that stopped part-way says to start over.

The layers that seeded wallets, chain records, alerts, orders and swaps left the code on
8 December 2026 with [trading](business/trading.md) and
[wallets and the chain](business/wallets-and-chain.md).

For a development database only, `register_foundation load-synthetic-opening` opens a share
class's register from a JSON file with synthetic member UUIDs and whole-share amounts, attributed
to an active staff user, then verifies it. Loading the same file twice records one opening; invalid
input rolls back the opening and the member references it created. A loaded opening initialises
the register the HTTP routes serve for that class. The loader requires `DEBUG=True` and refuses
before accessing the database when it is off. Use only a development database; do not enable
debugging on a deployed instance to run it. Read-only `register_foundation verify` remains
available with debugging off. From `backend/`:

```json
{
  "operation_id": "78e39ef6-4c7c-4b38-8311-268ac67086b5",
  "effective_on": "2026-09-20",
  "holdings": [{ "member": "b0169d39-35b2-4f97-aa0a-fb027c1b167f", "shares": "100" }]
}
```

```bash
python manage.py register_foundation load-synthetic-opening --token TOKEN_UUID --actor STAFF_USER_ID --input opening.json
```

## Stop and clean up

- `make dev-down` runs `docker compose down`: it stops the stack and removes its containers. The
  database, Redis data, uploads and virus signatures stay in their volumes for the next start.
- `make dev-clean` asks first, then also deletes those volumes and the images the stack built, so
  the next start migrates a new database; run `make dev-seed` again for the demo. Compose names the
  project `ledova`, so from any checkout this deletes that one local stack's data; a
  `COMPOSE_PROJECT_NAME` in the environment points it at that project instead.
- `make docker-prune` reclaims space across every project on the machine: dangling images, unused
  unnamed volumes and the build cache. Docker asks before each step.

## Run individual components

| Component                    | Command from the repository root          |
| ---------------------------- | ----------------------------------------- |
| Dashboard/shared development | `npm ci && npm run dev:dashboard`         |
| Backend dependencies         | `make install-backend`                    |
| Backend server               | `cd backend && make run`                  |
| Worker                       | `cd backend && make worker`               |
| Mobile development server    | `cd mobile && make install && make start` |

Backend commands require a filled local `.env` file in `backend/` and reachable PostgreSQL and
Redis. Outside Compose, run `python manage.py migrate` and `python manage.py check_rls_roles` from
`backend/` before starting the server
([row-level security roles](operations/configuration.md#row-level-security-roles)). Optional
providers stay unavailable until configured; native policy testing requires a Ledova build rather
than Expo Go.

PDF generation also needs Pango and fonts covering the names being recorded. The backend image
and CI install Noto core, CJK and emoji fonts. On macOS, install Pango with `brew install pango`;
if a standalone Python cannot find its libraries, set
`DYLD_FALLBACK_LIBRARY_PATH="$(brew --prefix)/lib"` before direct Python commands. For Make,
pass it as an argument: `make preflight DYLD_FALLBACK_LIBRARY_PATH="$(brew --prefix)/lib"`.
macOS strips loader variables inherited by its system Make binary.
This loader path is never passed into the isolated upload checker.

## Troubleshooting

Check the environment and the command's actual outcome before changing code.

| Symptom                                                                    | Check and remedy                                                                                                                                                                                              |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard serves old code after restart                                    | Rebuild its image; Compose has no dashboard source volume. Keep the backend and worker images aligned too.                                                                                                    |
| Signup has no email                                                        | On the local debug stack, read the code in the backend log; otherwise check the [email configuration](operations/configuration.md#email).                                                                     |
| Cookie writes return CSRF 403                                              | Put the dashboard origin in `DJANGO_CSRF_TRUSTED_ORIGINS`; clearing localStorage does not clear cookies.                                                                                                      |
| PostgreSQL refuses `ledova_app` or `ledova_operator` on an existing volume | The volume was initialised without trust authentication; set the roles' passwords as [row-level security roles](operations/configuration.md#row-level-security-roles) shows.                                  |
| Backend tests cannot start                                                 | Start PostgreSQL and supply the isolated test database and role settings; the backend suites run on PostgreSQL only.                                                                                          |
| Backend `make lint` reports _No module named black_ (or isort, flake8)     | The lint tools are host development requirements, not in the backend image: run `make install-backend`, then `cd backend && make lint` ([backend verification](engineering/testing.md#backend-verification)). |
| Type-check cannot find Expo configuration                                  | Install mobile dependencies inside `mobile/`, or run `make check`. A root package copy is not proof Metro can resolve it.                                                                                     |
| `make check` reports `contracts/` files no tree reaches                    | Build output left from before the contracts were removed, which Git no longer ignores. Delete the leftover `contracts/` directory.                                                                            |
| Many unrelated PostgreSQL failures                                         | Check alias and principal selection, role credentials and another runner sharing the same test database before blaming a policy. Use a separate database per worktree.                                        |
| Missing rows only with `select_related`                                    | Check parent policy visibility ([policy catalogue](engineering/security.md#policy-catalogue)).                                                                                                                |
| Database transaction remains aborted after a caught error                  | A caught permission or integrity error still aborts PostgreSQL's transaction. Verify the connection and the savepoint or rollback boundary.                                                                   |
| A test hangs in JSON rendering                                             | A mock probably returned another mock. Supply a concrete response value and inspect a faulthandler dump.                                                                                                      |
| All assertions pass but the test process fails                             | Inspect the exit status and teardown: leaked React queries, unmounted components or unresolved promises can fail after assertions finish.                                                                     |
| Upload returns 503                                                         | Check Redis and ClamAV readiness and signature loading; there is no scanner bypass. `UPLOAD_PROCESS_MEMORY_BYTES` or `UPLOAD_PROCESS_CPU_SECONDS` below 1 refuses every upload.                               |
| Backend logs `Upload workers run without RLIMIT_AS`                        | Expected on macOS; on Linux it is a fault to investigate ([upload limits](operations/jobs-and-storage.md#upload-limits)).                                                                                     |

For native build and device failures, use
[native probes](engineering/mobile-releases.md#native-probes). For private files, notifications and
register verification, use [recovery](operations/recovery.md).

Next: [configuration](operations/configuration.md),
[testing](engineering/testing.md) or [operations](operations/README.md).
