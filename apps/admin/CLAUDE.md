# Admin

- Never indexed. It shares no code with `apps/web` beyond `packages/`.
- The session is an HttpOnly cookie. Do not store tokens in the browser.
- Read data with TanStack Query through `src/api.ts`, parsed with a shared schema.
