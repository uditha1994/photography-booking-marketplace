# API

- A module writes only to its own tables and calls other modules through their
  exported services.
- Routes require sign-in unless marked `@Public()`. Admin routes carry
  `@Roles('ADMIN')` and live under `/v1/admin`.
- Validate input with `ZodPipe` and a schema from `@pbm/shared`.
- Filter by the signed-in user's id in the query, so another person's record is
  not found.
- Imports end in `.js`. Classes used for injection must be value imports.
- Tests run against `pbm_test`. `pnpm --filter @pbm/api test`.
- New migration: `pnpm --filter @pbm/api db:migrate:dev --name <change>`.
