import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // Generating the client needs no database, so an unset URL is allowed here.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
