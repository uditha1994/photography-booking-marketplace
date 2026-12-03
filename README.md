# Photography booking marketplace

A booking platform for photography services in Sri Lanka. A client finds a
verified photographer, books a defined package on a confirmed date, and leaves a
review that is tied to a real booking.

| Part | Path | Port |
| --- | --- | --- |
| API, NestJS | `apps/api` | 4000 |
| Public site and dashboards, Next.js | `apps/web` | 3000 |
| Admin console, React and Vite | `apps/admin` | 5173 |
| Shared schemas | `packages/shared` | |
| Shared components | `packages/ui` | |

Read the [architecture](docs/README.md) first, then
[CONTRIBUTING.md](CONTRIBUTING.md).

## Run it locally

Needs Node 22.13 or later and Docker.

```bash
corepack enable
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env
```

Set `JWT_SECRET` in `apps/api/.env` and `NEXTAUTH_SECRET` in `apps/web/.env.local`,
each from `openssl rand -base64 48`. Then:

```bash
pnpm db:up
pnpm build
pnpm db:migrate
pnpm db:seed
pnpm storage:setup
pnpm dev
```

The seed creates `client@example.test`, `vendor@example.test` and
`admin@example.test` with the password in `SEED_DEMO_PASSWORD`.

## Checks

```bash
pnpm format:check && pnpm build && pnpm lint && pnpm typecheck && pnpm test
```

## Branches

`main` holds released code. Development happens on `dev`.
