/**
 * Proves a backup can be restored. It dumps the source database (or takes a dump
 * file given with --dump), restores it into a scratch database on the same server,
 * then checks that:
 *   - every committed migration is applied and none is missing,
 *   - each table holds the same number of rows as the source,
 *   - the application's own client can read bookings with their history.
 * The scratch database is dropped at the end. Exits non-zero on any difference.
 *
 *   pnpm --filter @pbm/api restore:test
 *   pnpm --filter @pbm/api restore:test --dump ./backup.dump
 *
 * RESTORE_SOURCE_URL names the database to check, and defaults to DATABASE_URL.
 * pg_dump and pg_restore come from the PATH when they are there, and otherwise from
 * the postgres service in docker-compose.yml.
 */
import 'dotenv/config';
import { execFileSync, spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const { values } = parseArgs({ options: { dump: { type: 'string' } } });
const sourceUrl = process.env.RESTORE_SOURCE_URL ?? process.env.DATABASE_URL;
if (!sourceUrl) throw new Error('Set RESTORE_SOURCE_URL or DATABASE_URL');

const source = new URL(sourceUrl);
const sourceName = source.pathname.slice(1);
const scratch = new URL(sourceUrl);
scratch.pathname = `/${sourceName}_restore`;
const scratchName = `${sourceName}_restore`;
const server = new URL(sourceUrl);
server.pathname = '/postgres';

function onPath(tool: string): boolean {
  return spawnSync('which', [tool]).status === 0;
}

/** Runs a PostgreSQL client tool, here or in the docker compose postgres service. */
function pgTool(tool: string, args: string[], io: { stdin?: string; stdout?: string }) {
  const local = onPath(tool);
  const [command, argv] = local
    ? [tool, args]
    : ['docker', ['compose', 'exec', '-T', 'postgres', tool, ...args]];
  const stdin = io.stdin ? openSync(io.stdin, 'r') : 'ignore';
  const stdout = io.stdout ? openSync(io.stdout, 'w') : 'inherit';
  try {
    const result = spawnSync(command, argv, { stdio: [stdin, stdout, 'inherit'] });
    if (result.status !== 0) throw new Error(`${tool} failed with exit code ${result.status}`);
  } finally {
    if (typeof stdin === 'number') closeSync(stdin);
    if (typeof stdout === 'number') closeSync(stdout);
  }
}

async function onServer(sql: string) {
  const client = new pg.Client({ connectionString: server.toString() });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

async function rowCounts(url: string): Promise<Map<string, number>> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const tables = await client.query<{ name: string }>(
      `SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );
    const counts = new Map<string, number>();
    for (const { name } of tables.rows) {
      const result = await client.query<{ n: string }>(`SELECT count(*) AS n FROM "${name}"`);
      counts.set(name, Number(result.rows[0]!.n));
    }
    return counts;
  } finally {
    await client.end();
  }
}

const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(1)} s`;
const problems: string[] = [];
const work = mkdtempSync(join(tmpdir(), 'pbm-restore-'));

try {
  let dump = values.dump;
  if (!dump) {
    dump = join(work, 'backup.dump');
    const started = performance.now();
    pgTool('pg_dump', ['--format=custom', '--no-owner', '--no-acl', '-d', sourceUrl], {
      stdout: dump,
    });
    console.log(`Dumped ${sourceName} in ${seconds(started)}`);
  }

  await onServer(`DROP DATABASE IF EXISTS "${scratchName}" WITH (FORCE)`);
  await onServer(`CREATE DATABASE "${scratchName}"`);
  const started = performance.now();
  pgTool('pg_restore', ['--no-owner', '--no-acl', '--exit-on-error', '-d', scratch.toString()], {
    stdin: dump,
  });
  console.log(`Restored into ${scratchName} in ${seconds(started)}`);

  // Exits non-zero when a migration is missing or the history differs from the repository.
  try {
    execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'status'], {
      env: { ...process.env, DATABASE_URL: scratch.toString() },
      stdio: 'pipe',
    });
    console.log('Migrations: all applied');
  } catch (error) {
    const output = (error as { stdout?: Buffer }).stdout?.toString() ?? String(error);
    problems.push(`Migrations do not match the repository:\n${output}`);
  }

  const restored = await rowCounts(scratch.toString());
  if (!values.dump) {
    const original = await rowCounts(sourceUrl);
    for (const [table, count] of original) {
      const got = restored.get(table);
      if (got !== count) problems.push(`${table}: ${count} rows in the source, ${got} restored`);
    }
  }
  const total = [...restored.values()].reduce((sum, n) => sum + n, 0);
  console.log(`Tables: ${restored.size}, rows: ${total}`);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: scratch.toString() }),
  });
  try {
    const [users, bookings] = await Promise.all([prisma.user.count(), prisma.booking.count()]);
    const latest = await prisma.booking.findFirst({
      orderBy: { createdAt: 'desc' },
      include: { events: true },
    });
    if (latest && latest.events.length === 0) {
      problems.push(`Booking ${latest.reference} came back without its history`);
    }
    console.log(`Read back: ${users} users, ${bookings} bookings`);
  } catch (error) {
    problems.push(`The application cannot read the restored data: ${(error as Error).message}`);
  } finally {
    await prisma.$disconnect();
  }
} finally {
  await onServer(`DROP DATABASE IF EXISTS "${scratchName}" WITH (FORCE)`).catch(() => {});
  rmSync(work, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(`\nRestore test failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('\nRestore test passed');
