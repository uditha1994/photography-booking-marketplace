# Security

## Sign-in

| | Client and vendor | Admin |
| --- | --- | --- |
| Endpoint | `POST /v1/auth/login` | `POST /v1/auth/admin/login` |
| Accepts | CLIENT and VENDOR only | ADMIN only |
| Token audience | `web` | `admin` |
| Token kept in | Encrypted Auth.js cookie, server side | HttpOnly, SameSite=Strict cookie set by the API |
| Lifetime | 12 hours | 8 hours |

- Passwords are hashed with scrypt and a random salt per user.
- A wrong email, a wrong password, a suspended account and a wrong role return
  the same response, and the hash is computed in every case.
- Every request loads the user. A suspended user or a raised `tokenVersion` ends
  existing sessions at once. Refresh tokens are not needed until there is a
  mobile application.

## Authorisation

Three layers, each on the server.

1. Authentication on every route unless marked public.
2. Role on the route.
3. Ownership in the service: queries filter by the signed-in user's id, so
   another person's booking is not found rather than forbidden.

`apps/api/test/route-access.test.ts` finds every route in the running application
and checks it against these layers. The public routes are an explicit list, so a
new `@Public()` route fails the test until it is added there. Every other route
must name its roles, answer 401 without a token or with a forged one, and answer
403 to the wrong role. Every `/v1/admin` route must be admin only. Neither bucket
can be listed without credentials.

## Rate limits

Counted per key in fixed windows, in PostgreSQL (`RateLimitHit`), so a limit holds
across API instances without Redis. Over a limit the API answers 429
`RATE_LIMITED` with a `Retry-After` header.

| Limit | Counts | Allows |
| --- | --- | --- |
| Sign-in, per account | Hashed email, client and admin sign-in together | 10 in 15 minutes |
| Sign-in, per address | Caller's IP | 50 in 15 minutes |
| Sign-up | Caller's IP | 10 an hour |
| Uploads | User | 60 an hour |
| Messages | User | 60 in 10 minutes |
| Booking requests | User | 20 a day |
| Problem reports | User | 10 a day |

- The account limit stops guessing one person's password from many addresses. It
  keys on a hash, so no email address is stored in the counter table.
- The web server signs people in from the server, so it forwards the visitor's
  address in `X-Forwarded-For`. The API believes that header only from proxies
  named in `TRUST_PROXY`. If it does not name the web server and the load
  balancer, every visitor shares one address and the address limits fire for all
  of them at once.
- Counter rows older than a day are deleted every ten minutes.
- `RATE_LIMITS=off` is for tests only. The API refuses to start with it in
  production.

## Browser protections

- CORS allows the known web and admin origins only.
- A state-changing request that carries the admin cookie must come from the admin
  origin.
- The admin application sends `noindex` and is served from its own host.

## Files

- Portfolio images go to a public bucket. ID documents, selfies and deposit slips
  go to a private bucket with no public access.
- The API streams an ID document or selfie to a signed-in admin. There is no link
  that works without the session, and each read writes an audit entry. Only
  documents that belong to a submitted application can be opened.
- The type is read from the file's bytes and the size is limited to 10 MB, on the
  server. Object keys are random.
- A replaced document that no review refers to is deleted.
- Every image is decoded and encoded again before it is stored. That drops EXIF,
  including GPS position and camera serial numbers, and turns the picture
  upright first. A file whose bytes do not decode as the image it claims to be is
  refused.

## Contact masking

Until a booking is confirmed, the API leaves phone numbers and email addresses out
of every response and replaces ones typed into messages. Masking is applied where
the response is built, never in the interface alone.

- Messages are stored as written and masked on every read, for both sides. The
  message box runs the same function as people type, to show what the other side
  will see, but the API does not rely on it.
- Emails about messages never include the text.
- Integration tests check the booking detail, the list and the thread for the
  other side's email and phone before confirmation.
- A mask cannot catch everything, such as a number split across several messages.
  Reports are the backstop: the admin dispute view shows the messages as written,
  and each opening of it is audited.
- Public review text passes through the same mask on every read, in every
  status, and names the author by first name and last initial.

## Audit

Admin actions write an `AuditLog` row: who, what, on which record, when. That
includes reads of sensitive records (identity documents, dispute details with raw
messages), review moderation, suspension and reinstatement, dispute notes and
decisions, and every feature flag change.

## Vendor sign-up

`POST /v1/auth/register/vendor` creates a VENDOR account and nothing else: the
role is not an input. It says when an email is taken, which sign-in does not.
Email addresses are not verified yet. Booking emails go to the address given at
sign-up; verification comes before launch.

## Dependencies

CI runs `pnpm audit --audit-level high` on every pull request. A finding in a
package a dependency pins is fixed with an entry under `overrides` in
`pnpm-workspace.yaml`, with a comment saying why. Remove the entry once the
dependency ships the fix.

## Before launch

Done in week 8: rate limits, removal of location data from photos, the route and
file access test, a dependency audit with no findings, and a restore test that
runs in CI. Still open: email verification at sign-up, and a restore test against
the production provider's own backup once hosting is chosen.
