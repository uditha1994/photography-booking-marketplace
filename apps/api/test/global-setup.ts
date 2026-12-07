import { execFileSync } from 'node:child_process';
import { setupStorage } from '../scripts/storage-buckets.js';
import { loadEnv } from '../src/config/env.js';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://pbm:pbm_local_only@localhost:5432/pbm_test';

export default async function setup() {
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
    S3_ENDPOINT: 'http://localhost:7070',
    S3_REGION: 'us-east-1',
    S3_ACCESS_KEY_ID: 'pbm_local',
    S3_SECRET_ACCESS_KEY: 'pbm_local_only',
    S3_PUBLIC_BUCKET: 'pbm-test-public',
    S3_PRIVATE_BUCKET: 'pbm-test-private',
    PUBLIC_FILES_URL: 'http://localhost:7070/pbm-test-public',
    // Tests send email by calling drain(), so nothing runs behind their back.
    EMAIL_POLL_MS: '0',
    // Tests sign in far more often than people do. rate-limits.test.ts turns them on.
    RATE_LIMITS: 'off',
  });
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
  await setupStorage(loadEnv());
}
