import { execFileSync } from 'node:child_process';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://pbm:pbm_local_only@localhost:5432/pbm_test';

export default function setup() {
  // Tests delete rows, so they refuse any database that is not named for tests.
  if (!new URL(TEST_DATABASE_URL).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must name a database ending in _test');
  }
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: TEST_DATABASE_URL,
    JWT_SECRET: 'test-only-secret-that-is-long-enough-for-hs256',
    WEB_ORIGIN: 'http://localhost:3000',
    ADMIN_ORIGIN: 'http://localhost:5173',
  });
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
}
