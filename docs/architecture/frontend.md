# Frontend

## Surfaces

| Surface | Application | Path | Rendering | Indexed |
| --- | --- | --- | --- | --- |
| Public marketplace | `apps/web` | `/` | Server | Yes |
| Client dashboard | `apps/web` | `/account` | Server, signed in | No |
| Vendor dashboard | `apps/web` | `/vendor` | Server, signed in | No |
| Admin console | `apps/admin` | separate host | Browser | No, blocked |

The admin console is its own application, so its code never reaches a public
visitor and it can be restricted by network.

## apps/web

```
src/
  app/
    (public)/        home, category and district pages, vendor profile, package
    (auth)/          sign-in, client sign-up, photographer join
    account/         client dashboard with the next booking, bookings and their detail
    vendor/          studio: application, packages with live ticket preview, calendar, bookings, earnings
    bookings/        booking actions shared by both sides, and the slip pass-through
    api/auth/        Auth.js route
  lib/               API client, session helpers
  components/        components used only by this application
```

- Pages are Server Components and call the API from the server. A Client
  Component is used where the person interacts, such as a form or a filter.
- The API access token stays in the encrypted Auth.js cookie and is read on the
  server only. It is never part of the session object the browser can fetch.
- Sign-in and sign-up take a `next` path, checked to stay on this site, so a
  visitor who signs up from a package page comes back to it.
- Deposit slips are private. The page links to `/bookings/[reference]/deposits/[id]/slip`,
  a route handler that fetches the slip with the server-side token.
- Each booking page has its message thread. The message box shows, as you type,
  what the other side will see while contact details are hidden. The thread
  reloads every 20 seconds while the page is in view.
- `account` and `vendor` layouts check the role on the server. The API checks it
  again on every request, and that second check is the one that counts.

### Public routes

| Route | Purpose | Week |
| --- | --- | --- |
| `/` | Home with the find form and category entry points | 1, 4 |
| `/find` | Turns the find form into a category and district address | 4 |
| `/[category]` | Category page with filters | 4 |
| `/[category]/[district]` | Category in a district, the address search engines index | 4 |
| `/photographers/[slug]` | Vendor profile, date check, packages, portfolio | 4 |
| `/photographers/[slug]/packages/[id]` | Package with the full inclusion list | 4 |
| `/how-it-works` | The booking steps, from request to review | 7 |
| `/terms`, `/refunds`, `/privacy` | Policy pages, marked as drafts until legal review | 7 |
| `/sitemap.xml`, `/robots.txt` | Home, categories, approved profiles and policy pages. Built on request, with the vendor list cached for an hour | 7 |

Public pages set a canonical address without filters, and profiles add their first
portfolio photo for link previews. Every rating carries the number in text, never
stars alone.

Booking pages show the review, the client's review form once the booking is
completed, the vendor's one answer, and reported problems with a form to report
one. The package page reads `GET /v1/flags` and shows "Booking opens soon" in place
of the request form while client bookings are closed.

Filters and the date check are plain GET forms, so search works without
JavaScript and every result has an address that can be shared.

## apps/admin

React, Vite, React Router and TanStack Query. It talks to the API directly from
the browser with an HttpOnly cookie, so no token is readable by script. Sections:
vendor applications, disputes (messages as written, notes, a decision that can
cancel the booking), reviews (hide with a reason, show again), vendors (suspend
and reinstate), metrics, categories (open or closed, minimum prices) and feature
flags (on and off).

Filters such as a dispute's status are in the address, so a reload keeps them.

## packages/ui

Small components in the shadcn/ui style, written with Tailwind and used by both
applications. A component moves here when both applications need it, not before.
Colours, type, depth and motion are tokens in `packages/ui/src/theme.css`. See
[the design system](../design/README.md) before adding a screen.

## Rules

- Phone first. Most visitors arrive on one.
- Labels for a vendor type come from the API, not from a constant in a page.
- No bare "starting from" price anywhere. Use the package range.
- Interface text is kept out of logic so Sinhala and Tamil can be added in 1.2.
