# Backend

`apps/api` is a NestJS application in TypeScript, using ES modules and Prisma on
PostgreSQL.

## Modules

| Module | Owns | Arrives |
| --- | --- | --- |
| `identity` | Users, passwords, tokens, roles | Week 1 |
| `catalog` | Vendor types, categories, districts | Week 1 |
| `admin` | Feature flags, admin-only reads across modules | Week 1, grows |
| `vendors` | Vendor profile, verification, portfolio, shortlist, public marketplace reads | Week 2, 4 |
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

## Packages, minimum prices and availability

A package belongs to a service, such as Birthday, under a category, such as Family
and celebration. Only an approved vendor can write packages or block days.

| Endpoint | Does |
| --- | --- |
| `GET /v1/vendor/package-options` | Open services the vendor can sell, with each one's minimum price and required attributes |
| `GET`, `POST /v1/vendor/packages`, `PUT /v1/vendor/packages/:id` | List, create and change the vendor's own packages. New ones are drafts |
| `POST /v1/vendor/packages/:id/publish`, `.../archive` | Show it to clients, or take it down |
| `GET /v1/vendor/availability?from&to` | Blocked and booked days, three months by default, at most 400 days |
| `PUT`, `DELETE /v1/vendor/availability/:date` | Block or free a day, from today to two years ahead |
| `GET /v1/admin/categories`, `PATCH /v1/admin/categories/:id` | Open or close a category or service and set its minimum price, recorded in the audit log |

- Saving and publishing both check the current rules: the service and its
  category are open, the category takes packages rather than quotes only, the
  price is at least the minimum, the deposit is at most the price, and the
  attributes match the set and the service's required list. A minimum raised
  after a draft was saved stops that draft from being published.
- A service's own minimum wins over its category's. No minimum means none.
- Dates are calendar days in Sri Lanka (`Asia/Colombo`). A day with a confirmed
  booking cannot be freed; the unique key on vendor and date keeps two bookings
  off one day.

## Public marketplace

Open to signed-out visitors under `/v1/marketplace`. Responses never carry an email
address or phone number.

| Endpoint | Does |
| --- | --- |
| `GET /categories/:slug/vendors` | Approved vendors with a published package in the category. Filters: `district` (base or served), `date` (not blocked or booked), `service`, `language`, `femaleLed`, `drone`. Sort: `relevance` by default, `price-low`, `price-high`. Twelve a page |
| `GET /vendors/:slug` | Profile, portfolio and published packages |
| `GET /vendors/:slug/packages/:id` | One published package |
| `GET /vendors/:slug/dates/:date` | Whether the vendor is free that day |

A listing card carries a `PackageSpread`: one package by name and price, or the
range across several. Never a lone lowest price. `spreadPackages` in
`packages/shared` is the one place that rule is written.

Relevance counts the vendor's packages in the category, then how recently they
changed. Reviews and completed bookings join it in week 7. Filtering and sorting
happen in one query and in memory, which is fine for hundreds of vendors; the
proposal's search engine waits until a measurement says otherwise.

These reads join the vendor, package and availability tables. They only read, so
the rule that a module writes only its own tables still holds.

Signed-in clients keep a shortlist: `GET /v1/shortlist`, `PUT` and `DELETE
/v1/shortlist/:slug`.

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
