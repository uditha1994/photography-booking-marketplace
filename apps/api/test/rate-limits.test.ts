import { afterAll, describe, expect, it } from 'vitest';
import { trustProxy } from '../src/app.setup.js';
import { loadEnv } from '../src/config/env.js';
import { LIMITS } from '../src/rate-limit/limits.js';
import { RateLimitService } from '../src/rate-limit/rate-limit.service.js';
import { bookingFixture } from './booking-fixture.js';
import { PASSWORD, startTestApp } from './helpers.js';

const testApp = await startTestApp([], { RATE_LIMITS: 'on', TRUST_PROXY: 'loopback' });
const { app, prisma, http } = testApp;
afterAll(() => app.close());

let address = 0;
/** A different caller each time, as the load balancer in front would report it. */
const nextAddress = () => `203.0.113.${(address += 1)}`;

const signIn = (email: string, password: string, from = nextAddress()) =>
  http().post('/v1/auth/login').set('X-Forwarded-For', from).send({ email, password });

describe('sign-in', () => {
  it('stops guessing one account from many addresses, and leaves others alone', async () => {
    for (let attempt = 0; attempt < LIMITS.signInAccount.max; attempt += 1) {
      await signIn('client@example.test', 'not-the-password').expect(401);
    }
    const refused = await signIn('Client@Example.test', PASSWORD).expect(429);
    expect(refused.body.error.code).toBe('RATE_LIMITED');
    expect(refused.body.error.message).toMatch(/^Too many attempts\. Try again in \d+ minutes?$/);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(refused.headers['retry-after'])).toBeLessThanOrEqual(15 * 60);

    await signIn('vendor@example.test', PASSWORD).expect(200);
    // Admin sign-in counts against the same account.
    await http()
      .post('/v1/auth/admin/login')
      .set('X-Forwarded-For', nextAddress())
      .send({ email: 'client@example.test', password: PASSWORD })
      .expect(429);
  });

  it('stops one address trying many accounts', async () => {
    const from = nextAddress();
    for (let attempt = 0; attempt < LIMITS.signInAddress.max; attempt += 1) {
      await signIn(`nobody${attempt}@example.test`, 'not-the-password', from).expect(401);
    }
    await signIn('vendor@example.test', PASSWORD, from).expect(429);
    await signIn('vendor@example.test', PASSWORD).expect(200);
  });

  it('does not store email addresses in the keys', async () => {
    const keys = (await prisma.rateLimitHit.findMany()).map((row) => row.key);
    expect(keys.some((key) => key.startsWith('sign-in:account:'))).toBe(true);
    expect(keys.join(' ')).not.toContain('@');
  });
});

describe('sign-up', () => {
  it('limits new accounts from one address', async () => {
    const from = nextAddress();
    const register = (n: number) =>
      http()
        .post('/v1/auth/register/client')
        .set('X-Forwarded-For', from)
        .send({
          name: 'New Client',
          email: `new${n}@example.test`,
          phone: '0712345678',
          password: PASSWORD,
        });
    for (let n = 0; n < LIMITS.signUpAddress.max; n += 1) await register(n).expect(201);
    await register(99).expect(429);
    expect(await prisma.user.count({ where: { email: 'new99@example.test' } })).toBe(0);
  });
});

describe('signed-in limits', () => {
  it('counts messages per person, not per address', async () => {
    const f = await bookingFixture(testApp);
    const reference = await f.bookingAt('REQUESTED');
    const send = () =>
      http()
        .post(`/v1/bookings/${reference}/messages`)
        .set(f.client)
        .set('X-Forwarded-For', nextAddress())
        .send({ body: 'Is the venue parking fine?' });
    for (let n = 0; n < LIMITS.message.max; n += 1) await send().expect(201);
    await send().expect(429);
    // The other side of the booking still can.
    await http()
      .post(`/v1/bookings/${reference}/messages`)
      .set(f.vendor)
      .send({ body: 'Yes, there is parking.' })
      .expect(201);
  });
});

describe('the counters', () => {
  const limits = app.get(RateLimitService);
  const limit = { name: 'test', max: 2, windowSeconds: 60 };

  it('start again in the next window', async () => {
    const start = new Date('2026-12-07T10:00:00Z');
    await limits.hit(limit, 'someone', start);
    await limits.hit(limit, 'someone', start);
    await expect(limits.hit(limit, 'someone', start)).rejects.toMatchObject({ status: 429 });
    await limits.hit(limit, 'someone', new Date('2026-12-07T10:01:00Z'));
  });

  it('are deleted a day after their window', async () => {
    await limits.hit(limit, 'old', new Date('2026-12-01T10:00:00Z'));
    expect(await limits.sweep(new Date('2026-12-07T10:00:00Z'))).toBeGreaterThanOrEqual(1);
    expect(await prisma.rateLimitHit.count({ where: { key: 'test:old' } })).toBe(0);
  });
});

describe('trust proxy', () => {
  it('reads a hop count, a switch or a list of addresses', () => {
    expect(trustProxy('1')).toBe(1);
    expect(trustProxy('false')).toBe(false);
    expect(trustProxy('loopback, 10.0.0.0/8')).toBe('loopback, 10.0.0.0/8');
  });

  it('cannot be paired with limits off in production', () => {
    expect(() => loadEnv({ ...process.env, NODE_ENV: 'production', RATE_LIMITS: 'off' })).toThrow(
      /RATE_LIMITS/,
    );
  });
});
