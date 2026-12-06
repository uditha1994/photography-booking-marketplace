import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  addDays,
  type AdminReviewList,
  type BookingReview,
  maskContactDetails,
  REVIEW_CONTACT_PLACEHOLDER,
  type PublicPackage,
  type RatingBrief,
  REVIEW_WINDOW_DAYS,
  type ReviewInput,
  type ReviewModeration,
  type ReviewReplyInput,
  type ReviewView,
  reviewerName,
  type SessionUser,
  summariseRatings,
  todayInSriLanka,
  type VendorReviews,
} from '@pbm/shared';
import { AuditService } from '../audit/audit.service.js';
import { type BookingAccess, BookingsService } from '../bookings/bookings.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const reviewInclude = {
  booking: {
    select: { eventDate: true, packageSnapshot: true, client: { select: { name: true } } },
  },
} as const satisfies Prisma.ReviewInclude;
type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>;

const conflict = (code: string, message: string) => new ConflictException({ code, message });
const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
/** Public text never carries contact details, whatever the booking's status. */
const clean = (text: string | null) =>
  text === null ? null : maskContactDetails(text, REVIEW_CONTACT_PLACEHOLDER).text;

/** What a vendor's card shows about them, beyond their packages. */
export interface VendorTrust {
  rating: RatingBrief;
  completedBookings: number;
}

/**
 * Reviews. One per booking, written by the booking's client once it is completed,
 * so every review on the site comes from someone who booked and was photographed.
 */
@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async forBooking(user: SessionUser, reference: string): Promise<BookingReview> {
    const booking = await this.bookings.access(user, reference);
    return this.bookingReview(booking);
  }

  async write(user: SessionUser, reference: string, input: ReviewInput): Promise<BookingReview> {
    const booking = await this.bookings.access(user, reference);
    const until = writeUntil(booking);
    if (booking.party !== 'CLIENT') {
      throw conflict('NOT_REVIEWER', 'Only the client of a booking can review it');
    }
    if (!until) {
      throw conflict('NOT_COMPLETED', 'A booking can be reviewed once it is completed');
    }
    if (todayInSriLanka() > until) {
      throw conflict('REVIEW_CLOSED', `Reviews close ${REVIEW_WINDOW_DAYS} days after completion`);
    }
    try {
      await this.prisma.$transaction(async (tx) => {
        const review = await tx.review.create({
          data: {
            bookingId: booking.id,
            vendorId: booking.vendorId,
            rating: input.rating,
            comment: input.comment ? input.comment : null,
          },
        });
        await this.notifications.enqueue(tx, [
          {
            recipientId: booking.other.userId,
            template: 'review.received',
            cause: review.id,
            data: { ...booking.emailToOther, rating: input.rating },
          },
        ]);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('ALREADY_REVIEWED', 'This booking already has a review');
      }
      throw error;
    }
    this.notifications.kick();
    return this.bookingReview(booking);
  }

  /** The vendor's one public answer. */
  async reply(
    user: SessionUser,
    reference: string,
    input: ReviewReplyInput,
  ): Promise<BookingReview> {
    const booking = await this.bookings.access(user, reference);
    if (booking.party !== 'VENDOR') {
      throw conflict('NOT_VENDOR', 'Only the photographer can answer a review');
    }
    const { count } = await this.prisma.review.updateMany({
      where: { bookingId: booking.id, replyBody: null },
      data: { replyBody: input.body, repliedAt: new Date() },
    });
    if (count === 0) throw conflict('CANNOT_REPLY', 'There is no review waiting for an answer');
    return this.bookingReview(booking);
  }

  /** The visible reviews on a vendor's profile, newest first. */
  async forVendor(vendorId: string, limit = 20): Promise<VendorReviews> {
    const [ratings, rows] = await Promise.all([
      this.prisma.review.findMany({
        where: { vendorId, isHidden: false },
        select: { rating: true },
      }),
      this.prisma.review.findMany({
        where: { vendorId, isHidden: false },
        include: reviewInclude,
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);
    return {
      summary: summariseRatings(ratings.map((row) => row.rating)),
      items: rows.map(toView),
    };
  }

  /** Ratings and completed bookings for many vendors at once, for listing cards. */
  async trust(vendorIds: string[]): Promise<Map<string, VendorTrust>> {
    const [ratings, completed] = await Promise.all([
      this.prisma.review.groupBy({
        by: ['vendorId'],
        where: { vendorId: { in: vendorIds }, isHidden: false },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      this.prisma.booking.groupBy({
        by: ['vendorId'],
        where: { vendorId: { in: vendorIds }, status: 'COMPLETED' },
        _count: { _all: true },
      }),
    ]);
    const result = new Map<string, VendorTrust>(
      vendorIds.map((id) => [id, { rating: { average: null, count: 0 }, completedBookings: 0 }]),
    );
    for (const row of ratings) {
      const average = row._avg.rating;
      result.get(row.vendorId)!.rating = {
        average: average === null ? null : Math.round(average * 10) / 10,
        count: row._count._all,
      };
    }
    for (const row of completed) result.get(row.vendorId)!.completedBookings = row._count._all;
    return result;
  }

  // ----------------------------------------------------------------- admin

  async adminList(hidden: boolean | undefined): Promise<AdminReviewList> {
    const rows = await this.prisma.review.findMany({
      where: hidden === undefined ? {} : { isHidden: hidden },
      include: { booking: { include: { client: true, vendor: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        bookingReference: row.booking.reference,
        vendor: { slug: row.booking.vendor.slug, displayName: row.booking.vendor.displayName },
        clientName: row.booking.client.name,
        rating: row.rating,
        // Admins read the text as written, to judge it.
        comment: row.comment,
        reply: row.replyBody,
        isHidden: row.isHidden,
        hiddenReason: row.hiddenReason,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async moderate(adminId: string, id: string, input: ReviewModeration): Promise<AdminReviewList> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.review.updateMany({
        where: { id },
        data: input.hidden
          ? { isHidden: true, hiddenReason: input.reason }
          : { isHidden: false, hiddenReason: null },
      });
      if (count === 0) throw new NotFoundException('No such review');
      await this.audit.record(
        {
          actorId: adminId,
          action: input.hidden ? 'review.hidden' : 'review.shown',
          entityType: 'Review',
          entityId: id,
          ...(input.hidden ? { details: { reason: input.reason } } : {}),
        },
        tx,
      );
    });
    return this.adminList(undefined);
  }

  private async bookingReview(booking: BookingAccess): Promise<BookingReview> {
    const row = await this.prisma.review.findUnique({
      where: { bookingId: booking.id },
      include: reviewInclude,
    });
    const until = writeUntil(booking);
    return {
      review: row ? toView(row) : null,
      canWrite: booking.party === 'CLIENT' && !row && until !== null && todayInSriLanka() <= until,
      writeUntil: until,
      canReply: booking.party === 'VENDOR' && row !== null && row.replyBody === null,
      hiddenReason: row?.isHidden ? row.hiddenReason : null,
    };
  }
}

/** The last day a completed booking can be reviewed, or null if it is not completed. */
function writeUntil(booking: BookingAccess): string | null {
  if (booking.status !== 'COMPLETED' || !booking.completedAt) return null;
  return addDays(todayInSriLanka(booking.completedAt), REVIEW_WINDOW_DAYS);
}

function toView(row: ReviewRow): ReviewView {
  return {
    id: row.id,
    rating: row.rating,
    comment: clean(row.comment),
    author: reviewerName(row.booking.client.name),
    packageTitle: (row.booking.packageSnapshot as PublicPackage).title,
    eventMonth: row.booking.eventDate.toISOString().slice(0, 7),
    createdAt: row.createdAt.toISOString(),
    reply:
      row.replyBody && row.repliedAt
        ? { body: clean(row.replyBody)!, at: row.repliedAt.toISOString() }
        : null,
  };
}
