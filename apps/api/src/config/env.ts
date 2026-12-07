import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  WEB_ORIGIN: z.url(),
  ADMIN_ORIGIN: z.url(),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_PUBLIC_BUCKET: z.string().min(1),
  S3_PRIVATE_BUCKET: z.string().min(1),
  PUBLIC_FILES_URL: z.url(),
  /** smtp://user:pass@host:port. Without it, emails are written to the log instead. */
  SMTP_URL: z.url().optional(),
  MAIL_FROM: z.string().min(3).default('Shotbook <bookings@shotbook.lk>'),
  /** How often the outbox worker looks for email to send. 0 turns the worker off. */
  EMAIL_POLL_MS: z.coerce.number().int().min(0).default(5000),
  /** Request limits. Off only for tests, which sign in more often than people do. */
  RATE_LIMITS: z.enum(['on', 'off']).default('on'),
  /**
   * Which proxies may say who the caller is in X-Forwarded-For: Express's trust proxy
   * value, such as "loopback" or "loopback, 10.0.0.0/8". It must name the web server
   * and any load balancer, or every visitor counts as the web server's address.
   */
  TRUST_PROXY: z.string().min(1).default('loopback'),
});
export type Env = z.infer<typeof Env>;

export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = Env.refine((env) => env.NODE_ENV !== 'production' || env.RATE_LIMITS === 'on', {
    message: 'RATE_LIMITS cannot be off in production',
    path: ['RATE_LIMITS'],
  }).safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid configuration\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
