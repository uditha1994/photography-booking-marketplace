import {
  addDays,
  type BookingAction,
  BookingAction as Actions,
  type BookingDetail,
  type BookingStatus,
  nextStatus,
  todayInSriLanka,
} from '@pbm/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startTestApp } from './helpers.js';

const { app, prisma, http, login } = await startTestApp();
afterAll(() => app.close());

// The smallest content that is still a PNG by its signature.
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('slip'),
]);

const attributes = {
  hours: 3,
  shooters: 1,
  editedImages: 150,
  rawDelivery: true,
  albumIncluded: false,
  droneIncluded: false,
  videoIncluded: false,
  travelRadiusKm: 25,
  turnaroundDays: 7,
};

type Auth = { Authorization: string };
const bearer = (token: string): Auth => ({ Authorization: `Bearer ${token}` });
let vendor: Auth;
let client: Auth;
let otherClient: Auth;
let packageId: string;
let vendorId: string;
let day = addDays(todayInSriLanka(), 30);
const nextDay = () => (day = addDays(day, 1));

beforeAll(async () => {
  const demo = await prisma.vendor.findUniqueOrThrow({ where: { slug: 'demo-studio' } });
  vendorId = demo.id;
  const birthday = await prisma.category.findFirstOrThrow({ where: { slug: 'birthday' } });
  const created = await prisma.package.create({
    data: {
      vendorId: demo.id,
      categoryId: birthday.id,
      title: 'Birthday party, 3 hours',
      priceCents: 3_200_000,
      depositCents: 800_000,
      attributes,
      status: 'PUBLISHED',
    },
  });
  packageId = created.id;
  vendor = bearer((await login('vendor@example.test').expect(200)).body.accessToken);

  const signUp = async (email: string) => {
    const { body } = await http()
      .post('/v1/auth/register/client')
      .send({ name: 'Nadee Perera', email, phone: '0712345678', password: PASSWORD })
      .expect(201);
    expect(body.user.role).toBe('CLIENT');
    return bearer(body.accessToken);
  };
  client = await signUp('nadee@example.test');
  otherClient = await signUp('someone@example.test');
});

const request = (overrides: Record<string, unknown> = {}, as = client) =>
  http()
    .post('/v1/bookings')
    .set(as)
    .send({
      packageId,
      eventDate: nextDay(),
      district: 'colombo',
      venue: 'Galle Face',
      ...overrides,
    });

const act = (reference: string, action: string, from: string, as: Auth) =>
  http().post(`/v1/bookings/${reference}/${action}`).set(as).send({ from });

const sendSlip = (reference: string, as = client, amount = '800000') =>
  http()
    .post(`/v1/bookings/${reference}/deposits`)
    .set(as)
    .field({ amountCents: amount, paidOn: todayInSriLanka() })
    .attach('slip', PNG, 'slip.png');

const fetchBooking = async (reference: string, as: Auth) =>
  (await http().get(`/v1/bookings/${reference}`).set(as).expect(200)).body as BookingDetail;

/** A booking moved to a status through the API, the way people would. */
async function bookingAt(status: 'REQUESTED' | 'ACCEPTED' | 'CONFIRMED'): Promise<string> {
  const { body } = await request().expect(201);
  if (status === 'REQUESTED') return body.reference;
  await act(body.reference, 'accept', 'REQUESTED', vendor).expect(200);
  if (status === 'ACCEPTED') return body.reference;
  await sendSlip(body.reference).expect(201);
  await act(body.reference, 'confirm', 'ACCEPTED', vendor).expect(200);
  return body.reference;
}

describe('booking from request to confirmed', () => {
  it('moves between two test accounts, revealing contacts only at the end', async () => {
    const eventDate = addDays(day, 1);
    const requested = await request().expect(201);
    const reference: string = requested.body.reference;
    expect(reference).toMatch(/^SB-[2-9A-Z]{6}$/);
    expect(requested.body).toMatchObject({
      status: 'REQUESTED',
      eventDate,
      viewer: 'CLIENT',
      totalCents: 3_200_000,
      depositCents: 800_000,
      contact: null,
      actions: ['cancel'],
      canSubmitDeposit: false,
    });
    expect(requested.body.package.title).toBe('Birthday party, 3 hours');

    // Commission is recorded at the Free plan's rate, which is zero.
    const row = await prisma.booking.findUniqueOrThrow({ where: { reference } });
    expect(row.commissionRateBps).toBe(0);
    expect(row.commissionCents).toBe(0);
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBeCloseTo(24 * 3600 * 1000, -4);

    const seen = await fetchBooking(reference, vendor);
    expect(seen).toMatchObject({ viewer: 'VENDOR', clientName: 'Nadee Perera', contact: null });
    expect(seen.actions).toEqual(['accept', 'decline']);
    expect(JSON.stringify(seen)).not.toContain('0712345678');

    const accepted = await act(reference, 'accept', 'REQUESTED', vendor).expect(200);
    expect(accepted.body.status).toBe('ACCEPTED');
    // Nothing to confirm until a slip arrives.
    expect(accepted.body.actions).toEqual(['cancel']);

    const slip = await sendSlip(reference).expect(201);
    expect(slip.body.status).toBe('ACCEPTED');
    expect(slip.body.deposits).toMatchObject([{ amountCents: 800_000, status: 'SUBMITTED' }]);
    expect(slip.body.contact).toBeNull();
    const file = await prisma.storedFile.findFirstOrThrow({ where: { kind: 'DEPOSIT_SLIP' } });
    expect(file.visibility).toBe('PRIVATE');

    const confirmed = await act(reference, 'confirm', 'ACCEPTED', vendor).expect(200);
    expect(confirmed.body).toMatchObject({
      status: 'CONFIRMED',
      contact: { name: 'Nadee Perera', email: 'nadee@example.test', phone: '0712345678' },
      deposits: [{ status: 'CONFIRMED' }],
    });
    const forClient = await fetchBooking(reference, client);
    expect(forClient.contact).toMatchObject({ name: 'Demo Studio', email: 'vendor@example.test' });

    const block = await prisma.availabilityBlock.findUniqueOrThrow({
      where: { vendorId_date: { vendorId, date: new Date(`${eventDate}T00:00:00Z`) } },
    });
    expect(block.bookingId).toBe(row.id);
    expect(forClient.events.map((event) => [event.fromStatus, event.toStatus, event.by])).toEqual([
      [null, 'REQUESTED', 'CLIENT'],
      ['REQUESTED', 'ACCEPTED', 'VENDOR'],
      ['ACCEPTED', 'CONFIRMED', 'VENDOR'],
    ]);
  });

  it('frees the day when a confirmed booking is cancelled', async () => {
    const reference = await bookingAt('CONFIRMED');
    await act(reference, 'cancel', 'CONFIRMED', client).expect(200);
    const blocks = await prisma.availabilityBlock.count({
      where: { vendorId, date: new Date(`${day}T00:00:00Z`) },
    });
    expect(blocks).toBe(0);
  });
});

describe('invalid transitions', () => {
  it('rejects every action the table does not allow, for both sides', async () => {
    const references = {
      REQUESTED: await bookingAt('REQUESTED'),
      ACCEPTED: await bookingAt('ACCEPTED'),
      CONFIRMED: await bookingAt('CONFIRMED'),
    };
    const sides = { CLIENT: client, VENDOR: vendor } as const;
    for (const [status, reference] of Object.entries(references)) {
      for (const action of Actions.options) {
        for (const [party, auth] of Object.entries(sides)) {
          if (nextStatus(action, status as BookingStatus, party as 'CLIENT' | 'VENDOR')) continue;
          const { body } = await act(reference, action, status, auth).expect(409);
          expect(body.error.code, `${party} ${action} from ${status}`).toBe('INVALID_TRANSITION');
        }
      }
      // Nothing moved.
      expect((await fetchBooking(reference, client)).status).toBe(status);
    }
  });

  it('allows nothing out of a final status', async () => {
    const declined = await bookingAt('REQUESTED');
    await act(declined, 'decline', 'REQUESTED', vendor).expect(200);
    const cancelled = await bookingAt('REQUESTED');
    await act(cancelled, 'cancel', 'REQUESTED', client).expect(200);
    const byStatus: Record<string, string> = {
      DECLINED: declined,
      CANCELLED: cancelled,
    };
    for (const [status, reference] of Object.entries(byStatus)) {
      for (const action of Actions.options as BookingAction[]) {
        for (const auth of [client, vendor]) {
          await act(reference, action, status, auth).expect(409);
        }
      }
    }
  });

  it('refuses a change from a status the booking has already left', async () => {
    const reference = await bookingAt('REQUESTED');
    await act(reference, 'accept', 'REQUESTED', vendor).expect(200);
    const { body } = await act(reference, 'accept', 'REQUESTED', vendor).expect(409);
    expect(body.error.code).toBe('STATUS_CHANGED');
    // Two answers at once: only one of them lands.
    const race = await bookingAt('REQUESTED');
    const results = await Promise.all([
      act(race, 'accept', 'REQUESTED', vendor),
      act(race, 'decline', 'REQUESTED', vendor),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    const events = await prisma.bookingEvent.count({ where: { booking: { reference: race } } });
    expect(events).toBe(2);
  });

  it('rejects an unknown action and a wrong expected status', async () => {
    const reference = await bookingAt('REQUESTED');
    // Each action has its own route, so an unknown one is not a route at all.
    await act(reference, 'approve', 'REQUESTED', vendor).expect(404);
    await act(reference, 'accept', 'PAID', vendor).expect(400);
  });

  it('confirms only with a slip, and completes only on or after the day', async () => {
    const reference = await bookingAt('ACCEPTED');
    expect((await act(reference, 'confirm', 'ACCEPTED', vendor).expect(409)).body.error.code).toBe(
      'DEPOSIT_REQUIRED',
    );
    await sendSlip(reference).expect(201);
    await act(reference, 'confirm', 'ACCEPTED', vendor).expect(200);
    expect(
      (await act(reference, 'complete', 'CONFIRMED', vendor).expect(409)).body.error.code,
    ).toBe('TOO_EARLY');
  });

  it('expires a request nobody answered in 24 hours, when it is next read', async () => {
    const reference = await bookingAt('REQUESTED');
    await prisma.booking.update({
      where: { reference },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const { body } = await act(reference, 'accept', 'REQUESTED', vendor).expect(409);
    expect(body.error.code).toBe('STATUS_CHANGED');
    const seen = await fetchBooking(reference, client);
    expect(seen.status).toBe('EXPIRED');
    expect(seen.events.at(-1)).toMatchObject({
      fromStatus: 'REQUESTED',
      toStatus: 'EXPIRED',
      by: null,
    });
  });
});

describe('requests', () => {
  it('refuses a blocked day, a day too soon, an unserved district and a repeat', async () => {
    const blocked = nextDay();
    await http().put(`/v1/vendor/availability/${blocked}`).set(vendor).send({}).expect(200);
    const code = async (body: Record<string, unknown>, status: number) =>
      (await request(body).expect(status)).body.error.code;
    expect(await code({ eventDate: blocked }, 409)).toBe('DATE_UNAVAILABLE');
    expect(await code({ eventDate: todayInSriLanka() }, 400)).toBe('DATE_OUT_OF_RANGE');
    expect(await code({ district: 'jaffna' }, 400)).toBe('OUTSIDE_SERVICE_AREA');
    expect(await code({ packageId: '00000000-0000-4000-8000-000000000000' }, 404)).toBe(
      'NOT_FOUND',
    );

    const first = await request().expect(201);
    const again = await request({ eventDate: first.body.eventDate }).expect(409);
    expect(again.body.error.code).toBe('ALREADY_REQUESTED');
  });

  it('lets only clients request, and only signed-in people read', async () => {
    await request({}, vendor).expect(403);
    await http().post('/v1/bookings').send({ packageId }).expect(401);
    await http().get('/v1/bookings').expect(401);
  });
});

describe('who sees what', () => {
  it("never finds someone else's booking", async () => {
    const reference = await bookingAt('ACCEPTED');
    await http().get(`/v1/bookings/${reference}`).set(otherClient).expect(404);
    await act(reference, 'cancel', 'ACCEPTED', otherClient).expect(404);
    await sendSlip(reference, otherClient).expect(404);
    const { body } = await http().get('/v1/bookings').set(otherClient).expect(200);
    expect(body.items).toEqual([]);
  });

  it('lists bookings for each side', async () => {
    const mine = await http().get('/v1/bookings').set(client).expect(200);
    const theirs = await http().get('/v1/bookings').set(vendor).expect(200);
    expect(mine.body.items.length).toBeGreaterThan(0);
    expect(theirs.body.items.length).toBe(mine.body.items.length);
    expect(JSON.stringify(theirs.body)).not.toContain('nadee@example.test');
  });

  it('shows the slip to the two sides only', async () => {
    const reference = await bookingAt('ACCEPTED');
    const { body } = await sendSlip(reference).expect(201);
    const slip = `/v1/bookings/${reference}/deposits/${body.deposits[0].id}/slip`;
    const seen = await http().get(slip).set(vendor).expect(200);
    expect(seen.headers['cache-control']).toBe('private, no-store');
    await http().get(slip).set(client).expect(200);
    await http().get(slip).set(otherClient).expect(404);
  });
});

describe('deposits', () => {
  it('takes a slip only once the booking is accepted, one at a time', async () => {
    const requested = await bookingAt('REQUESTED');
    expect((await sendSlip(requested).expect(409)).body.error.code).toBe('DEPOSIT_NOT_DUE');

    const reference = await bookingAt('ACCEPTED');
    expect((await sendSlip(reference, client, '99999999').expect(400)).body.error.code).toBe(
      'VALIDATION_FAILED',
    );
    const first = await sendSlip(reference).expect(201);
    expect((await sendSlip(reference).expect(409)).body.error.code).toBe('DEPOSIT_PENDING');

    // The vendor did not receive it, so the client sends another.
    const rejected = await http()
      .post(`/v1/bookings/${reference}/deposits/${first.body.deposits[0].id}/reject`)
      .set(vendor)
      .expect(200);
    expect(rejected.body.deposits[0].status).toBe('REJECTED');
    expect((await fetchBooking(reference, client)).canSubmitDeposit).toBe(true);
    await sendSlip(reference).expect(201);
  });

  it('refuses a file that is not an image', async () => {
    const reference = await bookingAt('ACCEPTED');
    const { body } = await http()
      .post(`/v1/bookings/${reference}/deposits`)
      .set(client)
      .field({ amountCents: '800000', paidOn: todayInSriLanka() })
      .attach('slip', Buffer.from('not an image'), 'slip.png')
      .expect(400);
    expect(body.error.code).toBe('UNSUPPORTED_FILE');
  });
});
