import {
  type AdminDisputeDetail,
  type AdminMetrics,
  type BookingDetail,
  CONTACT_PLACEHOLDER,
} from '@pbm/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MAILER, type MemoryMailer } from '../src/notifications/mailer.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { bookingFixture } from './booking-fixture.js';
import { ADMIN_ORIGIN, startTestApp } from './helpers.js';

const testApp = await startTestApp();
const { app, prisma, http, adminCookie } = testApp;
afterAll(() => app.close());

const mailer = app.get<MemoryMailer>(MAILER);
const outbox = app.get(NotificationsService);
let f: Awaited<ReturnType<typeof bookingFixture>>;
let cookie: string;

beforeAll(async () => {
  f = await bookingFixture(testApp);
  cookie = await adminCookie();
});
beforeEach(async () => {
  await outbox.drain();
  mailer.sent.length = 0;
});

const adminGet = (path: string) => http().get(`/v1/admin${path}`).set('Cookie', cookie);
const adminSend = (method: 'post' | 'put', path: string, body: object) =>
  http()[method](`/v1/admin${path}`).set('Cookie', cookie).set('Origin', ADMIN_ORIGIN).send(body);

const reason = 'The photographer did not arrive at the venue on the day.';
const report = (reference: string, as = f.client, body: object = { category: 'NO_SHOW', reason }) =>
  http().post(`/v1/bookings/${reference}/disputes`).set(as).send(body);

describe('reporting a problem on a booking', () => {
  it('is open to either side once the booking is accepted, one report at a time', async () => {
    const requested = await f.bookingAt('REQUESTED');
    const refused = await report(requested).expect(409);
    expect(refused.body.error.code).toBe('CANNOT_DISPUTE');

    const reference = await f.bookingAt('ACCEPTED');
    await outbox.drain();
    mailer.sent.length = 0;
    await report(reference, f.otherClient).expect(404);
    await report(reference, f.client, { category: 'NO_SHOW', reason: 'too short' }).expect(400);

    const opened = (await report(reference).expect(201)).body as BookingDetail;
    expect(opened.canDispute).toBe(false);
    expect(opened.disputes).toEqual([
      expect.objectContaining({ category: 'NO_SHOW', status: 'OPEN', openedBy: 'CLIENT' }),
    ]);
    const second = await report(reference, f.vendor).expect(409);
    expect(second.body.error.code).toBe('CANNOT_DISPUTE');

    await outbox.drain();
    expect(mailer.sent.map((item) => item.to)).toEqual(['vendor@example.test']);
    expect(mailer.sent[0]!.text).toContain('Did not turn up');
  });
});

describe('admin dispute work', () => {
  it('is closed to everyone but admins', async () => {
    await http().get('/v1/admin/disputes').set(f.client).expect(403);
    await http().get('/v1/admin/disputes').set(f.vendor).expect(403);
    await http().get('/v1/admin/feature-flags').set(f.vendor).expect(403);
    await http().get('/v1/admin/metrics').set(f.client).expect(403);
    await http().get('/v1/admin/reviews').set(f.client).expect(403);
    await http().get('/v1/admin/vendors').set(f.vendor).expect(403);
  });

  it('shows the raw conversation, keeps notes and resolves without cancelling', async () => {
    const reference = await f.bookingAt('ACCEPTED');
    await http()
      .post(`/v1/bookings/${reference}/messages`)
      .set(f.vendor)
      .send({ body: 'Call me on 077 123 4567' })
      .expect(201);
    await report(reference, f.vendor, {
      category: 'DEPOSIT',
      reason: 'The client says they paid but no slip has arrived.',
    }).expect(201);

    const list = await adminGet('/disputes').expect(200);
    const summary = list.body.items.find(
      (item: { reference: string }) => item.reference === reference,
    );
    expect(summary).toMatchObject({ category: 'DEPOSIT', openedBy: 'VENDOR' });

    const detail = (await adminGet(`/disputes/${summary.id}`).expect(200))
      .body as AdminDisputeDetail;
    expect(detail.messages.map((item) => item.body)).toEqual(['Call me on 077 123 4567']);
    expect(JSON.stringify(detail)).not.toContain(CONTACT_PLACEHOLDER);
    expect(detail.canCancel).toBe(true);
    expect(
      await prisma.auditLog.count({ where: { action: 'dispute.read', entityId: summary.id } }),
    ).toBe(1);

    await adminSend('put', `/disputes/${summary.id}/notes`, {
      notes: 'Asked both for the slip.',
    }).expect(200);
    await adminSend('post', `/disputes/${summary.id}/resolve`, { resolution: 'short' }).expect(400);
    await http()
      .post(`/v1/admin/disputes/${summary.id}/resolve`)
      .set('Cookie', cookie)
      .send({ resolution: 'The slip arrived. Nothing more to do.' })
      .expect(403);
    const resolved = await adminSend('post', `/disputes/${summary.id}/resolve`, {
      resolution: 'The slip arrived. Nothing more to do.',
    }).expect(200);
    expect(resolved.body.dispute).toMatchObject({
      status: 'RESOLVED',
      notes: 'Asked both for the slip.',
    });
    expect(resolved.body.booking.status).toBe('ACCEPTED');
    await adminSend('post', `/disputes/${summary.id}/resolve`, {
      resolution: 'A second decision on the same report.',
    }).expect(409);

    await outbox.drain();
    const resolvedMail = mailer.sent.filter((item) => item.subject.includes('is resolved'));
    expect(resolvedMail.map((item) => item.to).sort()).toEqual([
      'nadee@example.test',
      'vendor@example.test',
    ]);
    expect(resolvedMail[0]!.text).toContain('The slip arrived');

    // Resolved, so another report can be made.
    const booking = (await http().get(`/v1/bookings/${reference}`).set(f.client).expect(200))
      .body as BookingDetail;
    expect(booking.canDispute).toBe(true);
  });

  it('cancels a confirmed booking with the decision, freeing the date', async () => {
    const reference = await f.bookingAt('CONFIRMED');
    const row = await prisma.booking.findUniqueOrThrow({ where: { reference } });
    const day = row.eventDate.toISOString().slice(0, 10);
    const date = () => http().get(`/v1/marketplace/vendors/demo-studio/dates/${day}`).expect(200);
    expect((await date()).body.available).toBe(false);

    await report(reference).expect(201);
    const dispute = await prisma.dispute.findFirstOrThrow({ where: { bookingId: row.id } });
    const resolved = await adminSend('post', `/disputes/${dispute.id}/resolve`, {
      resolution: 'The photographer cannot attend. The deposit is to be returned.',
      cancelBooking: true,
    }).expect(200);
    expect(resolved.body.booking.status).toBe('CANCELLED');
    expect(resolved.body.canCancel).toBe(false);
    expect((await date()).body.available).toBe(true);

    const seen = (await http().get(`/v1/bookings/${reference}`).set(f.vendor).expect(200))
      .body as BookingDetail;
    expect(seen.events.at(-1)).toMatchObject({ toStatus: 'CANCELLED', by: 'ADMIN' });

    await outbox.drain();
    const subjects = mailer.sent.map((item) => `${item.to} ${item.subject}`);
    for (const to of ['nadee@example.test', 'vendor@example.test']) {
      expect(subjects.some((line) => line.startsWith(to) && line.includes('was cancelled'))).toBe(
        true,
      );
      expect(subjects.some((line) => line.startsWith(to) && line.includes('is resolved'))).toBe(
        true,
      );
    }
  });
});

describe('feature flags', () => {
  it('holds back booking requests until clients are let in', async () => {
    expect((await http().get('/v1/flags').expect(200)).body).toEqual({ clientBookingsOpen: true });
    const flags = await adminGet('/feature-flags').expect(200);
    expect(flags.body.items.map((item: { key: string }) => item.key)).toContain(
      'CLIENT_BOOKINGS_OPEN',
    );

    await http()
      .put('/v1/admin/feature-flags/CLIENT_BOOKINGS_OPEN')
      .set('Cookie', cookie)
      .send({ enabled: false })
      .expect(403);
    await adminSend('put', '/feature-flags/NOT_A_FLAG', { enabled: false }).expect(404);
    await adminSend('put', '/feature-flags/CLIENT_BOOKINGS_OPEN', { enabled: false }).expect(200);
    try {
      expect((await http().get('/v1/flags').expect(200)).body.clientBookingsOpen).toBe(false);
      const { body } = await f.request().expect(409);
      expect(body.error.code).toBe('BOOKINGS_NOT_OPEN');
      expect(
        await prisma.auditLog.count({
          where: { action: 'flag.disabled', entityId: 'CLIENT_BOOKINGS_OPEN' },
        }),
      ).toBe(1);
    } finally {
      await adminSend('put', '/feature-flags/CLIENT_BOOKINGS_OPEN', { enabled: true }).expect(200);
    }
    await f.request().expect(201);
  });
});

describe('suspending a vendor', () => {
  it('takes them off the marketplace with a reason they can read, until reinstated', async () => {
    const status = (body: object) => adminSend('post', `/vendors/${f.demo.id}/status`, body);
    const approved = await adminGet('/vendors').expect(200);
    expect(approved.body.items.map((item: { slug: string }) => item.slug)).toContain('demo-studio');

    await status({ action: 'SUSPEND', reason: 'short' }).expect(400);
    await status({ action: 'REINSTATE' }).expect(409);
    await status({
      action: 'SUSPEND',
      reason: 'Two clients reported no-shows this month.',
    }).expect(200);
    try {
      await http().get('/v1/marketplace/vendors/demo-studio').expect(404);
      await f.request().expect(404);
      const own = await http().get('/v1/vendor/application').set(f.vendor).expect(200);
      expect(own.body).toMatchObject({
        status: 'SUSPENDED',
        statusReason: 'Two clients reported no-shows this month.',
      });
      const suspended = await adminGet('/vendors?status=SUSPENDED').expect(200);
      expect(suspended.body.items).toEqual([
        expect.objectContaining({ slug: 'demo-studio', statusReason: expect.any(String) }),
      ]);
      expect(
        await prisma.auditLog.count({ where: { action: 'vendor.suspended', entityId: f.demo.id } }),
      ).toBe(1);
    } finally {
      await status({ action: 'REINSTATE' }).expect(200);
    }
    await http().get('/v1/marketplace/vendors/demo-studio').expect(200);
    const own = await http().get('/v1/vendor/application').set(f.vendor).expect(200);
    expect(own.body.statusReason).toBeNull();
  });
});

describe('metrics', () => {
  it('counts the marketplace by week and by outcome', async () => {
    const { body } = (await adminGet('/metrics').expect(200)) as { body: AdminMetrics };
    expect(body.supply.approvedVendors).toBeGreaterThanOrEqual(1);
    expect(body.supply.withPublishedPackage).toBeGreaterThanOrEqual(1);
    expect(body.requestsByWeek).toHaveLength(8);
    const requests = body.requestsByWeek.reduce((sum, week) => sum + week.requests, 0);
    expect(requests).toBe(await prisma.booking.count());
    expect(body.openDisputes).toBe(await prisma.dispute.count({ where: { status: 'OPEN' } }));
    const { part, whole, rateBps } = body.reachedConfirmed;
    expect(whole).toBeGreaterThan(0);
    expect(whole).toBeLessThanOrEqual(requests);
    expect(rateBps).toBe(Math.round((part * 10_000) / whole));
    expect(body.reviewed).toEqual({ part: 0, whole: 0, rateBps: null });
  });
});
