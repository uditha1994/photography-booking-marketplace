# Infrastructure

## Environments

| | Local | Staging | Production |
| --- | --- | --- | --- |
| Branch | any | `dev` | `main` |
| Database | Docker PostgreSQL | Managed PostgreSQL | Managed PostgreSQL, daily backups |
| Files | Docker, VersityGW, S3-compatible | S3-compatible | S3-compatible behind a CDN |
| Deploy | none | Every merge to `dev` | Release merge to `main` |

Hosting providers are not chosen yet. The applications need a Node host for `api`
and `web`, a static host for `admin`, and managed PostgreSQL. Staging deployment
is added once that choice is made.

## Hosts

| Host | Application |
| --- | --- |
| `www` | `apps/web` |
| `api` | `apps/api` |
| `admin` | `apps/admin` |

`api` and `admin` must share a registrable domain, because the admin cookie is
SameSite=Strict.

## Configuration

Configuration comes from environment variables and is validated at startup. A
missing or malformed value stops the application. Each application has an
`.env.example`. Secrets are never committed.

`TRUST_PROXY` on the API must name every proxy in front of it, including the web
server, which signs people in from the server. Rate limits count by the address
those proxies report. See [security](security.md#rate-limits).

## Files

Any S3-compatible service works. `pnpm storage:setup` creates the public and
private buckets and lets anyone read the public one. It is safe to run again.

## Email

The API sends through any SMTP service named by `SMTP_URL`. Locally that is Mailpit
from `docker-compose.yml`, which keeps every message at http://localhost:8025.
Without `SMTP_URL`, emails are written to the log. The sender runs inside the API,
so there is no separate worker to deploy.

## Continuous integration

Every pull request into `dev` or `main`, and every push to those branches, runs
two jobs.

- `check`: dependency audit, formatting, build, lint, type check, then the unit
  and integration tests against a clean PostgreSQL.
- `e2e`: builds the applications, runs the Playwright tests in `e2e/` against a
  fresh database, then runs the restore test on the database they leave behind.

The end to end tests use their own ports, database (`pbm_e2e`) and buckets, so
they can run beside `pnpm dev`. Run them locally with `pnpm db:up`, `pnpm build`,
then `pnpm e2e`. The first time, install the browser with
`pnpm --filter @pbm/e2e exec playwright install chromium`.

| Test | Proves |
| --- | --- |
| `booking.spec.ts` | A client requests a package, the vendor accepts, the client sends a slip, the vendor confirms, and only then do both see contact details. On a phone and on a desktop. |
| `layout.spec.ts` | Public, client and vendor pages load and nothing is wider than a 360 pixel screen. |
| `sign-in.spec.ts` | The eleventh wrong password for one account in 15 minutes is refused, and the sign-in page says why. |

## Database changes

Migrations are committed and applied with `prisma migrate deploy`. A schema change
goes in its own pull request, apart from the feature that uses it. Seed data for
vendor types, categories, districts and the Free plan is idempotent. Demo accounts
are created only when `SEED_DEMO=true` and never in production.

## Backups

Daily managed backups from the PostgreSQL provider, once one is chosen.

`pnpm --filter @pbm/api restore:test` proves a backup can be used. It dumps the
database named by `RESTORE_SOURCE_URL` (or `DATABASE_URL`), restores it into a
scratch database on the same server, and fails unless every committed migration
is applied, every table has the same number of rows as the source, and the
application's own client can read bookings with their history. It reports how
long the dump and the restore took, then drops the scratch database.

To check a backup file instead, such as an export from the provider, pass
`--dump <file>`. Row counts are then not compared. It uses `pg_dump` and
`pg_restore` from the PATH when they are there, and otherwise from the postgres
service in `docker-compose.yml`.

CI runs it on every pull request. Before launch, and then every quarter, restore
a real production backup with `--dump` and keep the timings as the recovery time.
