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
formatting, lint, type check, migrations against a clean PostgreSQL, tests and
builds.

## Database changes

Migrations are committed and applied with `prisma migrate deploy`. A schema change
goes in its own pull request, apart from the feature that uses it. Seed data for
vendor types, categories, districts and the Free plan is idempotent. Demo accounts
are created only when `SEED_DEMO=true` and never in production.

## Backups

Daily managed backups, with a restore test before launch.
