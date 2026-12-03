# Backend

`apps/api` is a NestJS application in TypeScript, using ES modules and Prisma on
PostgreSQL.

## Modules

| Module | Owns | Arrives |
| --- | --- | --- |
| `identity` | Users, passwords, tokens, roles | Week 1 |
| `catalog` | Vendor types, categories, districts | Week 1 |
| `admin` | Feature flags, admin-only reads across modules | Week 1, grows |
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
- `prisma`, `config`, `common`, `storage` and `audit` are shared infrastructure, not
  domains. Admin endpoints live in the module that owns the data.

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

## Vendor application

```mermaid
stateDiagram-v2
    [*] --> DRAFT: first save
    DRAFT --> PENDING_REVIEW: vendor sends it
    PENDING_REVIEW --> APPROVED: admin approves
    PENDING_REVIEW --> REJECTED: admin rejects with a reason
    REJECTED --> PENDING_REVIEW: vendor sends it again
    APPROVED --> SUSPENDED: admin suspends, week 7
```

An application needs a profile, at least three portfolio photos, an ID photo and a
selfie. It is locked while under review. An approved vendor can change the profile
and portfolio but not the documents. Approval starts the Free plan in the same
transaction.

## Time-driven work

A booking request expires 24 hours after it is made. The API checks the deadline
on every read and write of a pending booking, so correctness never depends on a
scheduler. A scheduled sweep updates stored statuses for lists and metrics.

## Tests

Unit tests sit beside the code. Integration tests run the real Nest application
against PostgreSQL, because guards, constraints and transactions are what they
need to prove.
