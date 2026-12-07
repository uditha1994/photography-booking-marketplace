# Data model

PostgreSQL through Prisma. The schema is `apps/api/prisma/schema.prisma`.

```mermaid
erDiagram
    User ||--o| Vendor : owns
    VendorType ||--o{ Vendor : types
    VendorType ||--o{ Category : has
    Category ||--o{ Category : parent
    District ||--o{ VendorDistrict : served
    Vendor ||--o{ VendorDistrict : serves
    Vendor ||--o{ VendorVerification : submits
    Vendor ||--o{ PortfolioItem : shows
    Vendor ||--o{ Package : sells
    Category ||--o{ Package : groups
    Vendor ||--o{ AvailabilityBlock : blocks
    User ||--o{ Booking : requests
    Vendor ||--o{ Booking : receives
    Package ||--o{ Booking : defines
    Booking ||--o{ BookingEvent : records
    Booking ||--o{ DepositRecord : has
    Booking ||--o{ Message : carries
    Booking ||--o| Review : earns
    Vendor ||--o{ Review : collects
    Booking ||--o{ Dispute : raises
    User ||--o{ ShortlistItem : saves
    Vendor ||--o{ Subscription : holds
    Plan ||--o{ Subscription : prices
    Plan ||--o{ CommissionRule : sets
    StoredFile ||--o{ PortfolioItem : image
    StoredFile ||--o{ DepositRecord : slip
```

## Groups

| Group | Tables |
| --- | --- |
| Identity | `User` |
| Catalogue | `VendorType`, `Category`, `District` |
| Vendors | `Vendor`, `VendorDistrict`, `VendorVerification`, `PortfolioItem`, `ShortlistItem` |
| Offers | `Package`, `AvailabilityBlock` |
| Bookings | `Booking`, `BookingEvent`, `DepositRecord`, `Message`, `Review`, `Dispute` |
| Billing, dormant | `Plan`, `Subscription`, `CommissionRule` |
| Platform | `StoredFile`, `FeatureFlag`, `AuditLog`, `EmailOutbox`, `RateLimitHit` |

## Conventions

- UUID primary keys. `createdAt` and `updatedAt` where a row changes.
- Money is an integer number of cents in a column ending `Cents`.
- Rates are basis points in a column ending `Bps`. 10 per cent is 1000.
- Event dates are `DATE` columns. Everything else is `TIMESTAMPTZ`.
- Emails are stored in lower case.
- Deletes are soft where a booking may refer to the row: a package is archived, a
  vendor is suspended.

## Invariants and where they live

| Invariant | Enforced by |
| --- | --- |
| One review per booking | Unique key |
| Review only on a completed booking, by its client | Reviews service, inside the transaction |
| A review's vendor is its booking's vendor | Reviews service, copied when the review is written |
| Rating from 1 to 5 | Check constraint |
| Prices and deposits are not negative, deposit is not above the total | Check constraint |
| A vendor is unavailable on a date at most once | Unique key on vendor and date |
| One active subscription per vendor | Partial unique index |
| Package meets the category minimum and required attributes | Packages service, on publish |
| Booking always has a package and a snapshot | Required columns |
| An event causes at most one email to each person | Unique `EmailOutbox.dedupeKey` |
| One open dispute per booking | Bookings service, with the booking row locked |
| A limit counts each request once, across API instances | Primary key on key and window, incremented with one upsert |

## Notes

**Vendor type.** A row, not an enum, so a second service is added by seeding.

**Availability.** The calendar works in whole days. Confirming a booking writes an
`AvailabilityBlock` in the same transaction, and the unique key is what stops two
bookings on one date.

**Package snapshot.** A JSON copy of the title, price and attributes at the time of
the request. Later edits to the package do not touch it.

**Quotes.** `Enquiry` and `Quote` arrive with release 1.2. A booking will then refer
to a package or an accepted quote, and the package column becomes nullable with a
check that one of the two is present.

**Dormant billing.** Every vendor gets a subscription to the Free plan on approval.
The commission rule on that plan is zero. The result is stored on each booking.

**Reviews.** `Review.vendorId` repeats the booking's vendor so a profile lists its
reviews from one index. A hidden review keeps its row and the reason an admin gave.
The vendor may answer once, in public.

**Takedown.** A suspended vendor keeps their data. `Vendor.statusReason` holds the
reason they are shown, and the audit log holds who decided and when.

**Disputes.** Each has a category, the opener's account of it, the admin's notes and
the resolution.

**Rate limits.** `RateLimitHit` counts requests per key in fixed windows, such as
sign-ins from one address in a quarter of an hour. The API increments the row and
reads the count back in one statement. Windows older than a day are deleted. The
table holds no personal data beyond an IP address or an account id inside the key,
and nothing in it is needed after the window ends.
