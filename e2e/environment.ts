/**
 * Ports and settings for the end to end run. They differ from `pnpm dev`, so the run
 * can sit beside a developer's own servers and database.
 */
export const API_PORT = 4100;
export const WEB_PORT = 3100;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://pbm:pbm_local_only@localhost:5432/pbm_e2e';

/** The demo accounts' password in this run only. It is never used outside this database. */
export const PASSWORD = 'e2e-only-demo-password';

/** What the API needs. Values not set here come from apps/api/.env when it exists. */
export const apiEnv: Record<string, string> = {
  NODE_ENV: 'development',
  PORT: String(API_PORT),
  DATABASE_URL,
  JWT_SECRET: 'e2e-only-secret-that-is-long-enough-for-hs256',
  WEB_ORIGIN: WEB_URL,
  ADMIN_ORIGIN: 'http://localhost:5173',
  SEED_DEMO: 'true',
  SEED_DEMO_PASSWORD: PASSWORD,
  S3_ENDPOINT: 'http://localhost:7070',
  S3_REGION: 'us-east-1',
  S3_ACCESS_KEY_ID: 'pbm_local',
  S3_SECRET_ACCESS_KEY: 'pbm_local_only',
  S3_PUBLIC_BUCKET: 'pbm-e2e-public',
  S3_PRIVATE_BUCKET: 'pbm-e2e-private',
  PUBLIC_FILES_URL: 'http://localhost:7070/pbm-e2e-public',
  // The outbox sender stays off, so no email leaves the run.
  EMAIL_POLL_MS: '0',
  // Limits stay on, as in production. One run signs in a handful of times.
  RATE_LIMITS: 'on',
};

export const webEnv: Record<string, string> = {
  API_URL: `http://localhost:${API_PORT}`,
  NEXTAUTH_URL: WEB_URL,
  NEXTAUTH_SECRET: 'e2e-only-web-secret-that-is-long-enough',
};
