import {
  addDays,
  type BookingReview,
  type ListingPage,
  type PublicVendor,
  REVIEW_CONTACT_PLACEHOLDER,
  REVIEW_WINDOW_DAYS,
  todayInSriLanka,
} from '@pbm/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MAILER, type MemoryMailer } from '../src/notifications/mailer.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { type Auth, bookingFixture } from './booking-fixture.js';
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

const review = (reference: string, body: object, as: Auth = f.client) =>
  http().post(`/v1/bookings/${reference}/review`).set(as).send(body);
const readReview = async (reference: string, as: Auth) =>
  (await http().get(`/v1/bookings/${reference}/review`).set(as).expect(200)).body as BookingReview;
const profile = async () =>
  (await http().get('/v1/marketplace/vendors/demo-studio').expect(200)).body as PublicVendor;

/** A booking taken through the API to completed, with the event moved to yesterday. */
async function completedBooking(): Promise<string> {
  const reference = await f.bookingAt('CONFIRMED');
  const yesterday = addDays(todayInSriLanka(), -1);
  await prisma.booking.update({
    where: { reference },
    data: { eventDate: new Date(`${yesterday}T00:00:00Z`) },
  });
  await f.act(reference, 'complete', 'CONFIRMED', f.vendor).expect(200);
  return reference;
}

describe('a review comes only from a completed booking', () => {
  it('is refused on a booking at any other status', async () => {
    const requested = await f.bookingAt('REQUESTED');
    const accepted = await f.bookingAt('ACCEPTED');
    const confirmed = await f.bookingAt('CONFIRMED');
    const declined = await f.bookingAt('REQUESTED');
    await f.act(declined, 'decline', 'REQUESTED', f.vendor).expect(200);
    const cancelled = await f.bookingAt('ACCEPTED');
    await f.act(cancelled, 'cancel', 'ACCEPTED', f.client).expect(200);

    for (const reference of [requested, accepted, confirmed, declined, cancelled]) {
      const { body } = await review(reference, { rating: 5 }).expect(409);
      expect(body.error.code).toBe('NOT_COMPLETED');
      expect((await readReview(reference, f.client)).canWrite).toBe(false);
    }
    expect(await prisma.review.count()).toBe(0);
  });

  it('is written once, by the client, and nobody else can write it', async () => {
    const reference = await completedBooking();
    await outbox.drain();
    mailer.sent.length = 0;
    const before = await readReview(reference, f.client);
    expect(before).toMatchObject({ review: null, canWrite: true, canReply: false });
    expect(before.writeUntil).toBe(addDays(todayInSriLanka(), REVIEW_WINDOW_DAYS));

    await review(reference, { rating: 5 }, f.vendor).expect(403);
    await review(reference, { rating: 5 }, f.otherClient).expect(404);
    await review(reference, { rating: 6 }).expect(400);
    await review(reference, { rating: 0 }).expect(400);

    const written = await review(reference, {
      rating: 5,
      comment: 'Lovely photos, on time. Call me on 077 123 4567 to ask.',
    }).expect(201);
    expect(written.body).toMatchObject({ canWrite: false });
    expect(written.body.review).toMatchObject({ rating: 5, author: 'Nadee P.' });
    expect(written.body.review.comment).toBe(
      `Lovely photos, on time. Call me on ${REVIEW_CONTACT_PLACEHOLDER} to ask.`,
    );

    const again = await review(reference, { rating: 1 }).expect(409);
    expect(again.body.error.code).toBe('ALREADY_REVIEWED');
    expect(await prisma.review.count({ where: { booking: { reference } } })).toBe(1);

    // There is no other way in.
    await http().post('/v1/reviews').set(f.client).send({ rating: 5 }).expect(404);
    await outbox.drain();
    expect(mailer.sent.map((item) => item.to)).toEqual(['vendor@example.test']);
    expect(mailer.sent[0]!.subject).toContain('reviewed your booking');
  });

  it('closes when the review window has passed', async () => {
    const reference = await completedBooking();
    const booking = await prisma.booking.findUniqueOrThrow({ where: { reference } });
    await prisma.bookingEvent.updateMany({
      where: { bookingId: booking.id, toStatus: 'COMPLETED' },
      data: { createdAt: new Date(Date.now() - (REVIEW_WINDOW_DAYS + 1) * 24 * 3600 * 1000) },
    });
    const { body } = await review(reference, { rating: 4 }).expect(409);
    expect(body.error.code).toBe('REVIEW_CLOSED');
  });

  it('rejects a rating outside one to five in the database too', async () => {
    const reference = await completedBooking();
    const booking = await prisma.booking.findUniqueOrThrow({ where: { reference } });
    await expect(
      prisma.review.create({
        data: { bookingId: booking.id, vendorId: booking.vendorId, rating: 6 },
      }),
    ).rejects.toThrow();
  });
});

describe('reviews in public', () => {
  it('shows on the profile and the listing card, with one answer from the vendor', async () => {
    const reference = await completedBooking();
    await review(reference, { rating: 3, comment: 'Good, a little late.' }).expect(201);

    const shown = await profile();
    expect(shown.reviews.summary.count).toBe(2);
    expect(shown.reviews.summary.average).toBe(4);
    expect(shown.reviews.summary.counts).toEqual([0, 0, 1, 0, 1]);
    expect(shown.reviews.items[0]).toMatchObject({ rating: 3, author: 'Nadee P.', reply: null });
    expect(shown.completedBookings).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(shown)).not.toContain('Perera');

    await http()
      .post(`/v1/bookings/${reference}/review/reply`)
      .set(f.client)
      .send({ body: 'Thanks' })
      .expect(403);
    const replied = await http()
      .post(`/v1/bookings/${reference}/review/reply`)
      .set(f.vendor)
      .send({ body: 'Thank you. The traffic on Galle Road held us up.' })
      .expect(200);
    expect(replied.body.review.reply.body).toContain('Galle Road');
    expect(replied.body.canReply).toBe(false);
    await http()
      .post(`/v1/bookings/${reference}/review/reply`)
      .set(f.vendor)
      .send({ body: 'Again' })
      .expect(409);

    const listing = (await http().get('/v1/marketplace/categories/family/vendors').expect(200))
      .body as ListingPage;
    const card = listing.items.find((item) => item.slug === 'demo-studio')!;
    expect(card.rating).toEqual({ average: 4, count: 2 });
    expect(card.completedBookings).toBe(shown.completedBookings);
  });

  it('lets an admin hide a review with a reason, and show it again', async () => {
    const reference = await completedBooking();
    await review(reference, { rating: 1, comment: 'Rude and abusive words here.' }).expect(201);
    const target = await prisma.review.findFirstOrThrow({ where: { booking: { reference } } });

    const moderate = (body: object) =>
      http()
        .put(`/v1/admin/reviews/${target.id}/moderation`)
        .set('Cookie', cookie)
        .set('Origin', ADMIN_ORIGIN)
        .send(body);
    await http()
      .put(`/v1/admin/reviews/${target.id}/moderation`)
      .set(f.vendor)
      .send({})
      .expect(403);
    await moderate({ hidden: true, reason: 'short' }).expect(400);

    const count = (await profile()).reviews.summary.count;
    await moderate({ hidden: true, reason: 'Abusive language, against the review rules' }).expect(
      200,
    );
    const after = await profile();
    expect(after.reviews.summary.count).toBe(count - 1);
    expect(after.reviews.items.some((item) => item.id === target.id)).toBe(false);
    expect((await readReview(reference, f.client)).hiddenReason).toContain('Abusive');
    expect(
      await prisma.auditLog.count({ where: { action: 'review.hidden', entityId: target.id } }),
    ).toBe(1);

    const hiddenList = await http()
      .get('/v1/admin/reviews?hidden=true')
      .set('Cookie', cookie)
      .expect(200);
    expect(hiddenList.body.items.map((item: { id: string }) => item.id)).toEqual([target.id]);

    await moderate({ hidden: false }).expect(200);
    expect((await profile()).reviews.summary.count).toBe(count);
  });
});
