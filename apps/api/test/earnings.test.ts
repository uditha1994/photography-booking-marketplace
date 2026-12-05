import { addDays, type EarningsSummary, todayInSriLanka } from '@pbm/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookingFixture } from './booking-fixture.js';
import { startTestApp } from './helpers.js';

const testApp = await startTestApp();
const { app, prisma, http } = testApp;
afterAll(() => app.close());

let f: Awaited<ReturnType<typeof bookingFixture>>;
beforeAll(async () => {
  f = await bookingFixture(testApp);
});

const MINUTE = 60 * 1000;
const summary = async () =>
  (await http().get('/v1/vendor/earnings').set(f.vendor).expect(200)).body as EarningsSummary;

/** Moves the vendor's answer to a request a set time after it arrived. */
async function answeredAfter(reference: string, minutes: number) {
  const booking = await prisma.booking.findUniqueOrThrow({ where: { reference } });
  await prisma.bookingEvent.updateMany({
    where: { bookingId: booking.id, fromStatus: 'REQUESTED' },
    data: { createdAt: new Date(booking.createdAt.getTime() + minutes * MINUTE) },
  });
}

describe('vendor earnings', () => {
  it('starts empty, with no rate to show', async () => {
    const empty = await summary();
    expect(empty.upcoming).toEqual({
      bookings: 0,
      totalCents: 0,
      depositsReceivedCents: 0,
      balanceDueCents: 0,
    });
    expect(empty.months).toHaveLength(12);
    expect(empty.months[5]!.month).toBe(todayInSriLanka().slice(0, 7));
    expect(empty.requests).toMatchObject({
      received: 0,
      responseRateBps: null,
      medianResponseMinutes: null,
    });
  });

  it('adds up booked work, deposits received and how fast requests are answered', async () => {
    const upcoming = await f.bookingAt('CONFIRMED');
    await answeredAfter(upcoming, 30);

    const declined = await f.bookingAt('REQUESTED');
    await f.act(declined, 'decline', 'REQUESTED', f.vendor).expect(200);
    await answeredAfter(declined, 90);

    const unanswered = await f.bookingAt('REQUESTED');
    await prisma.booking.update({
      where: { reference: unanswered },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    // Completed last week: moved there directly, since the API completes only after the day.
    const done = await f.bookingAt('CONFIRMED');
    await answeredAfter(done, 120);
    const lastWeek = addDays(todayInSriLanka(), -7);
    await prisma.booking.update({
      where: { reference: done },
      data: { status: 'COMPLETED', eventDate: new Date(`${lastWeek}T00:00:00Z`) },
    });

    const result = await summary();
    expect(result.upcoming).toEqual({
      bookings: 1,
      totalCents: 3_200_000,
      depositsReceivedCents: 800_000,
      balanceDueCents: 2_400_000,
    });
    expect(result.completed).toEqual({ bookings: 1, totalCents: 3_200_000 });
    expect(result.requests).toEqual({
      received: 4,
      answered: 3,
      expired: 1,
      responseRateBps: 7_500,
      medianResponseMinutes: 90,
    });

    const upcomingRow = await prisma.booking.findUniqueOrThrow({ where: { reference: upcoming } });
    const month = (value: string) => result.months.find((item) => item.month === value);
    expect(
      month(upcomingRow.eventDate.toISOString().slice(0, 7))!.bookedCents,
    ).toBeGreaterThanOrEqual(3_200_000);
    expect(month(lastWeek.slice(0, 7))!.bookedCents).toBeGreaterThanOrEqual(3_200_000);
    expect(result.months.reduce((total, item) => total + item.bookedCents, 0)).toBe(6_400_000);
  });

  it('is for vendors only', async () => {
    await http().get('/v1/vendor/earnings').set(f.client).expect(403);
    await http().get('/v1/vendor/earnings').expect(401);
  });
});
