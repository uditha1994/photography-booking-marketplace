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
| `bookings` | Booking, status history, deposit record, vendor earnings, disputes | Week 5, 6 |
| `billing` | Plans, subscriptions, commission rules (dormant) | Schema in week 1 |
| `messaging` | Messages and contact masking | Week 6 |
| `notifications` | Email outbox and sending | Week 6 |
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
    R["Request"] --> H["helmet, CORS,<br/>origin check"] --> G1["AuthGuard<br/>token, user still active"] --> G2["RolesGuard"] --> G3["RateLimitGuard"] --> P["ZodPipe<br/>shared schema"] --> C["Controller"] --> S["Service"] --> D["Prisma"]
    S -. error .-> F["Error filter"]
```

- Every route requires sign-in unless it is marked `@Public()`. Forgetting the
  decorator fails closed.
- Input is validated with a schema from `packages/shared`. There is no second
  definition of a shape in the API.
- Errors share one body: `{ "error": { "code", "message", "details"? } }`.
- A route that someone could abuse by repeating it carries
  `@RateLimit([LIMITS.x, 'user' | 'ip' | 'email'])`. The limits live in
  `src/rate-limit/limits.ts`.
- Uploaded images are stored only as `StorageService.saveImage` encodes them
  again, without their metadata.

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
| `GET /vendors/:slug` | Profile, portfolio, published packages, rating summary and the latest 20 visible reviews |
| `GET /sitemap` | Every approved vendor's slug and when it last changed, for `sitemap.xml` |
| `GET /vendors/:slug/packages/:id` | One published package |
| `GET /vendors/:slug/dates/:date` | Whether the vendor is free that day |

A listing card carries a `PackageSpread`: one package by name and price, or the
range across several. Never a lone lowest price. `spreadPackages` in
`packages/shared` is the one place that rule is written.

Cards and profiles carry `rating` (mean of visible reviews to one decimal, and the
count) and `completedBookings`. Relevance is

```text
min(packages in the category, 5) + min(completed bookings, 10) + (average − 3) × min(reviews, 10)
```

so a vendor with no reviews scores on packages and completed work alone, the
rating counts for more as reviews add up, and a low average pulls a vendor down.
Ties go to the most recently changed. Filtering and sorting
happen in one query and in memory, which is fine for hundreds of vendors; the
proposal's search engine waits until a measurement says otherwise.

These reads join the vendor, package and availability tables. They only read, so
the rule that a module writes only its own tables still holds.

Signed-in clients keep a shortlist: `GET /v1/shortlist`, `PUT` and `DELETE
/v1/shortlist/:slug`.

## Bookings

`/v1/bookings` serves both sides. The signed-in user's id is in every query: a
client sees bookings they made, a vendor sees bookings for their studio, and any
other booking is not found.

| Route | Who | What |
| --- | --- | --- |
| `POST /v1/bookings` | Client | Request a package for a date, district and venue |
| `GET /v1/bookings`, `GET /v1/bookings/:reference` | Both | List and detail |
| `POST /v1/bookings/:reference/accept` and the other actions | By the table | `accept`, `decline`, `cancel`, `confirm`, `complete`, with the status the screen showed as `from` |
| `POST /v1/bookings/:reference/deposits` | Client | The bank slip as multipart, with the amount and the payment date |
| `POST /v1/bookings/:reference/deposits/:id/reject` | Vendor | The money did not arrive, so the client can send another slip |
| `GET /v1/bookings/:reference/deposits/:id/slip` | Both | Streams the private slip |

- A request snapshots the package, so later edits never change a booking. It is
  refused for a blocked day, a day before tomorrow, a district the vendor does not
  serve, or a second open booking with the same vendor on the same day.
- The allowed changes are one table, `BOOKING_TRANSITIONS` in
  `packages/shared/src/bookings.ts`, used by the API and by tests. A change the
  table does not allow answers `409 INVALID_TRANSITION`. A change from a status the
  booking has already left answers `409 STATUS_CHANGED`, because the update only
  matches the row while it still has the expected status.
- Confirming needs a slip waiting for the vendor. It marks the slip received and
  holds the day through `AvailabilityService` in the same transaction; if the day
  is taken, nothing changes. Cancelling a confirmed booking frees the day.
- Commission is recorded on every request at the rate of the vendor's plan, which
  is zero on Free. `BillingService.commissionFor` finds the rate.
- Email and phone numbers of the other side appear only on `CONFIRMED` and
  `COMPLETED` bookings.
- Each action has its own route. A single `:reference/:action` route would also
  catch `:reference/messages`.
- The list carries `unreadMessages` for the reader and `depositSubmitted`, so
  dashboards can say whose turn it is without opening each booking.

## Messaging

| Route | Who | What |
| --- | --- | --- |
| `GET /v1/bookings/:reference/messages` | Both | The thread. Reading it marks the other side's messages read |
| `POST /v1/bookings/:reference/messages` | Both | A message of up to 2,000 characters |

- `MessagingService` finds the booking through `BookingsService.access`, so the same
  user filter applies and someone else's thread is not found.
- Messages are stored as written. Until the booking is confirmed, every read passes
  them through `maskContactDetails` from `packages/shared/src/messages.ts`, for both
  sides, including the sender's own messages. Confirming reveals them without
  rewriting anything.
- The mask hides email addresses, also when spelt out with "at" and "dot", links,
  messaging short links such as `wa.me`, `@handles`, phone numbers written as
  digits with any separators, and seven or more number words in a row. Prices,
  dates and times are left alone.
- A thread takes messages while the booking is requested, accepted, confirmed or
  completed. Declined, expired and cancelled threads can be read but answer
  `409 THREAD_CLOSED` to a new message.
- The web page reloads the thread every 20 seconds while it is in view. There is no
  socket.

## Notifications

Email goes through a transactional outbox, `EmailOutbox`
([ADR 0008](../adr/0008-email-outbox.md)).

- A module that causes an email calls `NotificationsService.enqueue(tx, ...)` inside
  its own transaction. The email exists only if the change was saved.
- Each row has a `dedupeKey` of template, cause and recipient. The cause is the
  booking event, deposit or message id, so a retried request never sends twice.
- A worker inside the API claims due rows with `FOR UPDATE SKIP LOCKED` and leases
  them for five minutes, so several API instances can run at once. A failed send
  is retried after 1, 5 and 15 minutes, 1 hour and 4 hours, then marked `FAILED`.
- The worker checks every `EMAIL_POLL_MS` and is also started right after a commit.
  Tests set it to 0 and call `drain()`.
- Emails never contain message text, only who wrote and a link. Masked details
  cannot leak through an inbox.
- A message emails the other side only when it starts a run of unread messages.

| Template | To | When |
| --- | --- | --- |
| `booking.requested` | Vendor | A client requests a package |
| `booking.accepted`, `declined`, `confirmed`, `completed` | Client | The vendor acts |
| `booking.cancelled` | The other side | Either side cancels |
| `booking.expired` | Client | A request expires unanswered |
| `deposit.submitted` | Vendor | The client sends a slip |
| `deposit.rejected` | Client | The vendor did not receive the money |
| `message.received` | The other side | The first unread message in a run |

## Reviews

The `reviews` module owns `Review`. It finds bookings through
`BookingsService.access`, so the same user filter applies.

| Route | Who | What |
| --- | --- | --- |
| `GET /v1/bookings/:reference/review` | Both | The review, `canWrite`, `writeUntil`, `canReply` and any `hiddenReason` |
| `POST /v1/bookings/:reference/review` | Client | One to five stars and up to 1,000 characters |
| `POST /v1/bookings/:reference/review/reply` | Vendor | One public answer |
| `GET /v1/admin/reviews?hidden=` | Admin | All reviews, or hidden or shown ones |
| `PUT /v1/admin/reviews/:id/moderation` | Admin | Hide with a reason, or show again |

- A review exists only for a `COMPLETED` booking, written by its client, within 60
  days of completion. Anything else answers 409: `NOT_REVIEWER`, `NOT_COMPLETED`,
  `REVIEW_CLOSED`, or `ALREADY_REVIEWED` from the unique booking id. There is no
  other route that creates one.
- The vendor id is copied from the booking, so profile reads need no join.
- The vendor gets a `review.received` email. The completion email invites the
  client to write one.
- In public the author is "Nadee P." and the event is a month, not a day. The
  comment and the reply pass through `maskContactDetails` on every read.
- A hidden review leaves the profile and the rating, and both sides see the
  reason on the booking. Moderation is audited as `review.hidden` or
  `review.shown`.

## Disputes

`Dispute` belongs to `bookings`, which owns the booking it locks.

| Route | Who | What |
| --- | --- | --- |
| `POST /v1/bookings/:reference/disputes` | Both | Category and at least 20 characters |
| `GET /v1/admin/disputes?status=` | Admin | Open by default, or resolved |
| `GET /v1/admin/disputes/:id` | Admin | Both sides' details, history, slips and messages as written. Audited as `dispute.read` |
| `PUT /v1/admin/disputes/:id/notes` | Admin | Notes only admins see |
| `POST /v1/admin/disputes/:id/resolve` | Admin | The decision, and optionally `cancelBooking` |

- A report can be made on an accepted, confirmed, completed or cancelled booking,
  up to 60 days after the event, while no other report on it is open. Opening
  locks the booking row with `SELECT ... FOR UPDATE` and checks again, so two
  reports at once cannot both open. Otherwise 409 `CANNOT_DISPUTE`.
- The other side gets a `dispute.opened` email with the category, not the text.
- Resolving writes the decision once: a second attempt finds the report no longer
  open and answers 409. Both sides get `dispute.resolved` with the decision.
- With `cancelBooking`, the booking moves to `CANCELLED` in the same transaction,
  through the same status guard as any other change, with an `ADMIN` event, the
  date released if it was held and the cancellation emails.

## Takedown and feature flags

- `GET /v1/admin/vendors?status=` lists vendors with their published package count.
  `POST /v1/admin/vendors/:vendorId/status` suspends an approved vendor with a
  reason the vendor reads, or reinstates a suspended one. A suspended vendor
  leaves the marketplace and the sitemap at once and cannot be requested; bookings
  already made stay. Audited as `vendor.suspended` and `vendor.reinstated`.
- `CLIENT_BOOKINGS_OPEN` keeps booking requests closed until enough photographers
  are listed. Off, a request answers 409 `BOOKINGS_NOT_OPEN` and the package page
  says booking opens soon. A missing flag counts as off. It is seeded off; the
  demo accounts turn it on so local and test environments can book.
  `GET /v1/flags` is public and returns the flags the web site reads.
  `PUT /v1/admin/feature-flags/:key` changes one and is audited.

## Metrics

`GET /v1/admin/metrics` reads the live tables each time. No events are collected
in the browser.

| Figure | Counts |
| --- | --- |
| Supply | Approved vendors, those with a published package, applications waiting |
| Requests by week | Requests per Monday-to-Sunday week, last eight, and how many of them were ever confirmed |
| Answered in time | Of requests in the last 30 days that were answered or expired, those answered |
| Reached confirmed | Of requests in the last 90 days that are closed, those ever confirmed |
| Reviewed | Of completed bookings, those with a review |
| Left after contact | Of requests in the last 90 days that closed without confirming, those whose messages tried to share contact details |
| Open disputes | Reports waiting for a decision |

Rates carry `part`, `whole` and `rateBps`, which is null when the whole is zero.

## Vendor earnings

`GET /v1/vendor/earnings` sums the vendor's own bookings: confirmed work still to
come with deposits received and the balance due on the day, completed work, booked
value by event month from five months back to six ahead, and over the last 90
days how many requests were answered before they expired and the median time to
answer. The platform holds no money, so this is a planning view, not a balance.
Commission is not shown while billing is off.

## Vendor application

```mermaid
stateDiagram-v2
    [*] --> DRAFT: first save
    DRAFT --> PENDING_REVIEW: vendor sends it
    PENDING_REVIEW --> APPROVED: admin approves
    PENDING_REVIEW --> REJECTED: admin rejects with a reason
    REJECTED --> PENDING_REVIEW: vendor sends it again
    APPROVED --> SUSPENDED: admin suspends with a reason
    SUSPENDED --> APPROVED: admin reinstates
```

An application needs a profile, at least three portfolio photos, an ID photo and a
selfie. It is locked while under review. An approved vendor can change the profile
and portfolio but not the documents. Approval starts the Free plan in the same
transaction.

## Time-driven work

A booking request expires 24 hours after it is made. Before the API reads or
changes bookings it moves any overdue request to `EXPIRED`, with a system event and
the same status guard as any other change, so correctness never depends on a
scheduler. A scheduled sweep for metrics can come later; it is not needed for
correctness.

## Tests

Unit tests sit beside the code. Integration tests run the real Nest application
against PostgreSQL, because guards, constraints and transactions are what they
need to prove. Rate limits are off in tests except in `rate-limits.test.ts`,
which turns them on through `startTestApp([], { RATE_LIMITS: 'on' })`.
`route-access.test.ts` must pass for every new route. The browser tests are
described in [infrastructure](infrastructure.md#continuous-integration).
