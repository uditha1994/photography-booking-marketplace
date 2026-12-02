# 0005. Toolchain versions

**Decision.** Node 22, pnpm 11 workspaces, Turborepo, TypeScript 6, NestJS 12,
Prisma 7, Next.js 16 with next-auth 4, Vite 8, Vitest 5, Tailwind 4, Zod 4.

**Why not newer.** TypeScript 7 is outside the range typescript-eslint supports.
Prisma 8 is a release candidate. next-auth 5 is a beta, and sign-in should not
depend on one.

Next.js stays on 16.4 for now, because pnpm refuses releases younger than its
minimum age (`minimumReleaseAgeStrict`).
