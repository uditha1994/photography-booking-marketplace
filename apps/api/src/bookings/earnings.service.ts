import { Injectable } from '@nestjs/common';
import {
  type EarningsMonth,
  type EarningsSummary,
  median,
  monthRange,
  todayInSriLanka,
} from '@pbm/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { requireApprovedVendor } from '../vendors/approved-vendor.js';

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const MINUTE_MS = 60 * 1000;
/** How far back the request figures look. */
export const RESPONSE_WINDOW_DAYS = 90;

/**
 * What a vendor has booked, read from their own bookings. The platform holds no
 * money, so these are figures to plan with, not a balance.
 */
@Injectable()
export class EarningsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(userId: string, now: Date = new Date()): Promise<EarningsSummary> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const today = todayInSriLanka(now);
    const first = shiftMonth(today.slice(0, 7), -5);
    const range = monthRange(first, 12);
    const rangeEnd = shiftMonth(range[11]!, 1);

    const [booked, recent] = await Promise.all([
      this.prisma.booking.findMany({
        where: { vendorId: vendor.id, status: { in: ['CONFIRMED', 'COMPLETED'] } },
        select: {
          status: true,
          eventDate: true,
          totalCents: true,
          deposits: { where: { status: 'CONFIRMED' }, select: { amountCents: true } },
        },
      }),
      this.prisma.booking.findMany({
        where: {
          vendorId: vendor.id,
          createdAt: { gte: new Date(now.getTime() - RESPONSE_WINDOW_DAYS * 24 * 60 * MINUTE_MS) },
        },
        select: {
          status: true,
          createdAt: true,
          expiresAt: true,
          events: {
            where: { fromStatus: 'REQUESTED' },
            select: { toStatus: true, createdAt: true },
          },
        },
      }),
    ]);

    const upcoming = booked.filter(
      (row) => row.status === 'CONFIRMED' && toDay(row.eventDate) >= today,
    );
    const upcomingTotal = sum(upcoming.map((row) => row.totalCents));
    const depositsReceived = sum(
      upcoming.flatMap((row) => row.deposits.map((deposit) => deposit.amountCents)),
    );
    const completed = booked.filter((row) => row.status === 'COMPLETED');

    const byMonth = new Map<string, EarningsMonth>(
      range.map((month) => [month, { month, bookings: 0, bookedCents: 0 }]),
    );
    for (const row of booked) {
      if (row.eventDate < toDate(`${first}-01`) || row.eventDate >= toDate(`${rangeEnd}-01`))
        continue;
      const entry = byMonth.get(toDay(row.eventDate).slice(0, 7))!;
      entry.bookings += 1;
      entry.bookedCents += row.totalCents;
    }

    // A request is answered when the vendor accepted or declined it, and expired when
    // the deadline passed first, whether or not anyone has read it since.
    const responseMinutes: number[] = [];
    let answered = 0;
    let expired = 0;
    for (const row of recent) {
      const answer = row.events.find(
        (event) => event.toStatus === 'ACCEPTED' || event.toStatus === 'DECLINED',
      );
      if (answer) {
        answered += 1;
        responseMinutes.push(
          Math.round((answer.createdAt.getTime() - row.createdAt.getTime()) / MINUTE_MS),
        );
      } else if (row.status === 'EXPIRED' || (row.status === 'REQUESTED' && row.expiresAt <= now)) {
        expired += 1;
      }
    }
    const decided = answered + expired;

    return {
      upcoming: {
        bookings: upcoming.length,
        totalCents: upcomingTotal,
        depositsReceivedCents: depositsReceived,
        balanceDueCents: upcomingTotal - depositsReceived,
      },
      completed: {
        bookings: completed.length,
        totalCents: sum(completed.map((row) => row.totalCents)),
      },
      months: [...byMonth.values()],
      requests: {
        received: recent.length,
        answered,
        expired,
        responseRateBps: decided === 0 ? null : Math.round((answered * 10_000) / decided),
        medianResponseMinutes: median(responseMinutes),
      },
    };
  }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Moves a YYYY-MM month by whole months, either way. */
function shiftMonth(month: string, by: number): string {
  const [year, value] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, value - 1 + by, 1)).toISOString().slice(0, 7);
}
