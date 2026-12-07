# Agent instructions

Photography booking marketplace. Read [docs/architecture/overview.md](docs/architecture/overview.md)
before changing structure, and the instructions file of the application you are in.

## Stack

pnpm workspaces and Turborepo, TypeScript strict, NestJS 12 and Prisma 7 on
PostgreSQL, Next.js 16, React and Vite, Zod 4, Tailwind 4, Vitest.

## Commands

| Task | Command |
| --- | --- |
| Start PostgreSQL and file storage | `pnpm db:up` |
| Apply migrations, seed, create buckets | `pnpm db:migrate`, `pnpm db:seed`, `pnpm storage:setup` |
| Run everything | `pnpm dev` |
| Browser tests, after `pnpm build` | `pnpm e2e` |
| Restore test of a database | `pnpm --filter @pbm/api restore:test` |
| Check before a pull request | `pnpm format:check && pnpm build && pnpm lint && pnpm typecheck && pnpm test` |

## Rules

- Define the Zod schema in `packages/shared` first, then the API, then the interface.
- Write the tests with the feature.
- Say vendor in code and schema. "Photographer" is a label that comes from the vendor type.
- Never show a price without its package. No "starting from" figures.
- Money is integer cents in names ending `Cents`. Rates are basis points ending `Bps`.
- Contact details stay out of API responses until a booking is confirmed.
- A schema change goes in its own pull request. Never edit a committed migration.
- Do not add Redis, a queue or a search engine.
- Branches and commits follow [CONTRIBUTING.md](CONTRIBUTING.md). Nothing goes straight to `main`.
- Keep the proposal, pricing plans and other business documents out of this
  repository. It is public.
