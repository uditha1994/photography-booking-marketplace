/**
 * Builds a fresh database for the run: drops it, creates it, applies every migration,
 * seeds the demo accounts and photographers, and makes the storage buckets.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { apiEnv, DATABASE_URL } from './environment.js';

const target = new URL(DATABASE_URL);
const name = target.pathname.slice(1);
// The run deletes the whole database, so it refuses any name not meant for it.
if (!/^[a-z0-9_]+_e2e$/.test(name)) {
  throw new Error('E2E_DATABASE_URL must name a database ending in _e2e');
}

const server = new URL(DATABASE_URL);
server.pathname = '/postgres';
const client = new pg.Client({ connectionString: server.toString() });
await client.connect();
try {
  await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE "${name}"`);
} finally {
  await client.end();
}

const api = fileURLToPath(new URL('../apps/api', import.meta.url));
const run = (...args: string[]) =>
  execFileSync('pnpm', ['exec', ...args], {
    cwd: api,
    stdio: 'inherit',
    env: { ...process.env, ...apiEnv },
  });

run('prisma', 'migrate', 'deploy');
run('tsx', 'prisma/seed.ts');
run('tsx', 'scripts/setup-storage.ts');
