import { Injectable } from '@nestjs/common';
import {
  addDays,
  type AdminMetrics,
  maskContactDetails,
  rate,
  todayInSriLanka,
  weekStart,
} from '@pbm/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { visiblePackage } from '../vendors/marketplace.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKS = 8;
const CLOSED = new Set(['DECLINED', 'EXPIRED', 'CANCELLED']);

/**
 * The measures the roadmap names for launch, read straight from the live tables.
 * Admin-only reads across modules; nothing here writes.
 */
@Injectable()
export class AdminMetricsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(now: Date = new Date()): Promise<AdminMetrics> {
    const today = todayInSriLanka(now);
    const firstWeek = addDays(weekStart(today), -7 * (WEEKS - 1));
    const since90 = new Date(now.getTime() - 90 * DAY_MS);
    const since30 = new Date(now.getTime() - 30 * DAY_MS);
    // Requests made from the first Monday shown, in Sri Lankan time.
    const fromWeeks = new Date(`${firstWeek}T00:00:00+05:30`);
    const from = fromWeeks < since90 ? fromWeeks : since90;

    const [approved, withPackage, pending, openDisputes, completed, reviewed, requests] =
      await Promise.all([
        this.prisma.vendor.count({ where: { status: 'APPROVED' } }),
        this.prisma.vendor.count({
          where: { status: 'APPROVED', packages: { some: visiblePackage } },
        }),
        this.prisma.vendor.count({ where: { status: 'PENDING_REVIEW' } }),
        this.prisma.dispute.count({ where: { status: 'OPEN' } }),
        this.prisma.booking.count({ where: { status: 'COMPLETED' } }),
        this.prisma.booking.count({ where: { status: 'COMPLETED', review: { isNot: null } } }),
        this.prisma.booking.findMany({
          where: { createdAt: { gte: from } },
          select: {
            id: true,
            status: true,
            createdAt: true,
            expiresAt: true,
            events: {
              where: {
                OR: [{ fromStatus: 'REQUESTED' }, { toStatus: 'CONFIRMED' }],
              },
              select: { toStatus: true },
            },
          },
        }),
      ]);

    const everConfirmed = (row: (typeof requests)[number]) =>
      row.events.some((event) => event.toStatus === 'CONFIRMED');

    const weeks = Array.from({ length: WEEKS }, (_, index) => addDays(firstWeek, index * 7));
    const byWeek = new Map(weeks.map((week) => [week, { week, requests: 0, confirmed: 0 }]));
    for (const row of requests) {
      const entry = byWeek.get(weekStart(todayInSriLanka(row.createdAt)));
      if (!entry) continue;
      entry.requests += 1;
      if (everConfirmed(row)) entry.confirmed += 1;
    }

    // Answered means accepted or declined. Expired means the day ran out first. A
    // request the client withdrew is neither.
    let answered = 0;
    let decided = 0;
    for (const row of requests.filter((item) => item.createdAt >= since30)) {
      const answer = row.events.some(
        (event) => event.toStatus === 'ACCEPTED' || event.toStatus === 'DECLINED',
      );
      const expired =
        row.status === 'EXPIRED' || (row.status === 'REQUESTED' && row.expiresAt <= now);
      if (answer) answered += 1;
      if (answer || expired) decided += 1;
    }

    const recent = requests.filter((row) => row.createdAt >= since90);
    const settled = recent.filter((row) => everConfirmed(row) || CLOSED.has(row.status));
    const lost = recent.filter((row) => CLOSED.has(row.status) && !everConfirmed(row));
    const messages = await this.prisma.message.findMany({
      where: { bookingId: { in: lost.map((row) => row.id) } },
      select: { bookingId: true, body: true },
    });
    const triedToShare = new Set(
      messages.filter((item) => maskContactDetails(item.body).masked).map((item) => item.bookingId),
    );

    return {
      supply: {
        approvedVendors: approved,
        withPublishedPackage: withPackage,
        pendingApplications: pending,
      },
      requestsByWeek: [...byWeek.values()],
      answeredInTime: rate(answered, decided),
      reachedConfirmed: rate(settled.filter(everConfirmed).length, settled.length),
      reviewed: rate(reviewed, completed),
      leftAfterContact: rate(triedToShare.size, lost.length),
      openDisputes,
    };
  }
}
