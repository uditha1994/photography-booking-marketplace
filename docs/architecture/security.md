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

## Browser protections

- CORS allows the known web and admin origins only.
- A state-changing request that carries the admin cookie must come from the admin
  origin.
- The admin application sends `noindex` and is served from its own host.

## Files

- Portfolio images go to a public bucket. ID documents, selfies and deposit slips
  go to a private bucket with no public access.
- Private files are read through short-lived signed URLs issued after an
  authorisation check, and reading an ID document writes an audit entry.
- Type and size are checked on the server. Object keys are random.

## Contact masking

Until a booking is confirmed, the API leaves phone numbers and email addresses out
of every response and replaces ones typed into messages. Masking is applied where
the response is built, never in the interface alone.

## Audit

Admin actions write an `AuditLog` row: who, what, on which record, when.

## Before launch

Rate limits on sign-in and uploads, an authorisation check of every route and
file, a dependency audit and a restore test. These belong to week 8, and launch
depends on them.
