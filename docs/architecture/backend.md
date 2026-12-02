# Backend

`apps/api` is a NestJS application in TypeScript, using ES modules and Prisma on
PostgreSQL.

## Modules

| Module | Owns | Arrives |
| --- | --- | --- |
| `identity` | Users, passwords, tokens, roles | Week 1 |
| `catalog` | Vendor types, categories, districts | Week 1 |
| `admin` | Feature flags, audit log, admin-only reads | Week 1, grows |
| `vendors` | Vendor profile, verification, portfolio, shortlist | Week 2 |
| `packages` | Packages and attribute validation | Week 3 |
| `availability` | Blocked dates | Week 3 |
| `bookings` | Booking, status history, deposit record, disputes | Week 5 |
| `billing` | Plans, subscriptions, commission rules (dormant) | Schema in week 1 |
| `messaging` | Messages and contact masking | Week 6 |
| `notifications` | Email | Week 6 |
| `reviews` | Reviews | Week 7 |

Modules that have no behaviour yet exist as empty Nest modules, so the boundary
is visible before the code arrives.

### Boundaries

- A module writes only to its own tables.
- A module that needs something from another calls that module's exported
  service. It never imports another module's controller or internals.
- `prisma`, `config` and `common` are shared infrastructure, not domains.

## Request pipeline

```mermaid
flowchart LR
    R["Request"] --> H["helmet, CORS,<br/>origin check"] --> G1["AuthGuard<br/>token, user still active"] --> G2["RolesGuard"] --> P["ZodPipe<br/>shared schema"] --> C["Controller"] --> S["Service"] --> D["Prisma"]
    S -. error .-> F["Error filter"]
```

- Every route requires sign-in unless it is marked `@Public()`. Forgetting the
  decorator fails closed.
- Input is validated with a schema from `packages/shared`. There is no second
  definition of a shape in the API.
- Errors share one body: `{ "error": { "code", "message", "details"? } }`.

## API conventions

- Base path `/v1`. Health check at `/health`, outside the version.
- JSON in camelCase. Times in ISO 8601 UTC. Event dates as `YYYY-MM-DD`, read in
  Asia/Colombo.
- Money as integer cents in fields ending `Cents`. Currency is LKR.
- Lists use cursor pagination: `?cursor=&limit=`, returning `{ items, nextCursor }`.
- Admin endpoints live under `/v1/admin` and require the admin role.

## Package attributes

Service-specific fields live in a JSON column on the package. The shape comes
from code in `packages/shared`, the requirement comes from data.

1. A vendor type names an attribute set, for example `photography`.
2. The set is a Zod definition of every attribute that service can carry.
3. A category lists which of those attributes it requires.
4. Publishing a package validates it against the set and the category list.

Adding a service means seeding a vendor type and its categories and writing one
attribute set. No table changes.

## Time-driven work

A booking request expires 24 hours after it is made. The API checks the deadline
on every read and write of a pending booking, so correctness never depends on a
scheduler. A scheduled sweep updates stored statuses for lists and metrics.

## Tests

Unit tests sit beside the code. Integration tests run the real Nest application
against PostgreSQL, because guards, constraints and transactions are what they
need to prove.
