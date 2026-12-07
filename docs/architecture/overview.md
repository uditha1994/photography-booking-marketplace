# Architecture overview

One backend, four surfaces. The backend is a single NestJS application split into
modules by domain and deployed as one unit. The surfaces are three front ends in
two deployments: the Next.js application carries the public marketplace, the
client dashboard and the vendor dashboard, and a separate React application
carries the admin console.

```mermaid
flowchart TD
    subgraph people["People"]
        V["Visitor"]
        C["Client"]
        P["Vendor"]
        A["Admin"]
    end
    subgraph web["apps/web (Next.js)"]
        W1["Public marketplace<br/>server rendered, indexed"]
        W2["Client dashboard"]
        W3["Vendor dashboard"]
    end
    subgraph adm["apps/admin (React, Vite)"]
        AD["Admin console<br/>not indexed"]
    end
    subgraph api["apps/api (NestJS)"]
        M["identity, vendors, catalog, packages,<br/>availability, bookings, messaging, reviews,<br/>billing, admin, notifications"]
    end
    DB[("PostgreSQL")]
    S1[("Public bucket<br/>portfolios")]
    S2[("Private bucket<br/>ID documents, deposit slips")]
    EM["Transactional email"]

    V --> W1
    C --> W2
    P --> W3
    A --> AD
    W1 & W2 & W3 -->|"HTTPS JSON, bearer token"| M
    AD -->|"HTTPS JSON, HttpOnly cookie"| M
    M --> DB
    M --> S1
    M --> S2
    M --> EM
```

## Repository layout

```
apps/
  api/        NestJS backend, Prisma schema, seed
  web/        Next.js: public marketplace, client and vendor dashboards
  admin/      React and Vite admin console
packages/
  shared/     Zod schemas, types, constants used by every application
  ui/         React components used by web and admin
e2e/          Playwright tests of the built web app and API
docs/         Architecture and decisions
```

Dependencies point one way. Applications depend on packages. Packages never
depend on applications. `shared` depends only on Zod.

## Rules the whole system keeps

1. A price is never shown without the package that defines it. Listing cards show
   a range.
2. A review cannot exist without a completed booking.
3. A booking cannot exist without a package, and it keeps a snapshot of that
   package as it was when booked.
4. Nothing in the schema names one service. The vendor type decides categories,
   package attributes and labels. "Photographer" is a label, not a type.
5. The platform holds no money in the MVP. It records the deposit that the client
   paid to the vendor.
6. Billing exists and does nothing. Commission is calculated and stored on every
   booking at the plan rate, which is zero.
7. Contact details are masked in API responses until a booking is confirmed, not
   only in the interface.

## Build order

| Week | What gets built | Modules touched |
| --- | --- | --- |
| 1 | Monorepo, API skeleton, schema, sign-in for three roles, CI, seed data | identity, catalog, admin |
| 2 | Vendor onboarding, uploads, approval queue | vendors, identity, admin |
| 3 | Package builder, attribute validation, minimum prices, calendar | packages, availability, catalog |
| 4 | Public marketplace, search, vendor profile, shortlist | catalog, vendors, packages |
| 5 | Booking lifecycle and deposit record | bookings, billing |
| 6 | Masked messaging, email, dashboards | messaging, notifications |
| 7 | Reviews, disputes, feature flags, metrics, legal pages | reviews, admin |
| 8 | Hardening: end to end tests, rate limits, restore test | all |
| 9 | Fix what real onboarding reveals, public launch | all |

## Left out on purpose

Redis, a search engine, a message queue and a native application are not part of
the MVP. Each one is added when a measurement calls for it. PostgreSQL full text
search with indexed filters covers the expected catalogue.
