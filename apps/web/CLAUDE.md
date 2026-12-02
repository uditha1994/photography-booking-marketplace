# Web

- Server Components by default. Add `'use client'` only where a person interacts.
- Call the API from the server, through `src/lib/api.ts`. The access token never
  reaches the browser.
- Protect a dashboard page with `requireRole`. The API checks again.
- Public pages are indexed. Signed-in pages set `robots: { index: false }`.
- Phone layout first.
