import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AdminDisputeDetail,
  type AdminDisputeList,
  type BookingDetail,
  DISPUTE_CATEGORY_LABELS,
  type DisputeInput,
  type DisputeResolveInput,
  type PublicPackage,
  type SessionUser,
} from '@pbm/shared';
import { AuditService } from '../audit/audit.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { BookingEmailData } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BookingsService, canDispute } from './bookings.service.js';

const toDay = (date: Date) => date.toISOString().slice(0, 10);
const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'No such dispute' });
const OPEN_BOOKING = new Set(['REQUESTED', 'ACCEPTED', 'CONFIRMED']);

const detailInclude = {
  booking: {
    include: {
      vendor: { include: { user: true } },
      client: true,
      district: true,
      deposits: { orderBy: { submittedAt: 'asc' } },
      events: { orderBy: { createdAt: 'asc' }, include: { actor: { select: { id: true } } } },
      messages: { orderBy: { createdAt: 'asc' } },
      disputes: true,
    },
  },
} as const satisfies Prisma.DisputeInclude;
type DisputeRow = Prisma.DisputeGetPayload<{ include: typeof detailInclude }>;

/**
 * Problems reported on a booking, and an admin's handling of them. Disputes belong
 * to the bookings module because they are part of a booking's record.
 */
@Injectable()
export class DisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async open(user: SessionUser, reference: string, input: DisputeInput): Promise<BookingDetail> {
    const booking = await this.bookings.access(user, reference);
    await this.prisma.$transaction(async (tx) => {
      // Locking the booking row makes two reports at once wait for each other.
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${booking.id}::uuid FOR UPDATE`;
      const row = await tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        select: { status: true, eventDate: true, disputes: { select: { status: true } } },
      });
      if (!canDispute(row)) {
        throw new ConflictException({
          code: 'CANNOT_DISPUTE',
          message: row.disputes.some((item) => item.status === 'OPEN')
            ? 'A report on this booking is already open'
            : 'This booking cannot be reported now',
        });
      }
      const dispute = await tx.dispute.create({
        data: {
          bookingId: booking.id,
          openedById: user.id,
          category: input.category,
          reason: input.reason,
        },
      });
      await this.notifications.enqueue(tx, [
        {
          recipientId: booking.other.userId,
          template: 'dispute.opened',
          cause: dispute.id,
          data: {
            ...booking.emailToOther,
            actorName: booking.viewerName,
            category: DISPUTE_CATEGORY_LABELS[input.category],
          },
        },
      ]);
    });
    this.notifications.kick();
    return this.bookings.get(user, reference);
  }

  // ----------------------------------------------------------------- admin

  async list(status: 'OPEN' | 'RESOLVED'): Promise<AdminDisputeList> {
    const rows = await this.prisma.dispute.findMany({
      where: { status },
      include: { booking: { include: { vendor: true, client: true } } },
      orderBy: { createdAt: status === 'OPEN' ? 'asc' : 'desc' },
      take: 100,
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        reference: row.booking.reference,
        category: row.category,
        status: row.status,
        openedBy: row.openedById === row.booking.clientId ? 'CLIENT' : 'VENDOR',
        vendorName: row.booking.vendor.displayName,
        clientName: row.booking.client.name,
        eventDate: toDay(row.booking.eventDate),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  /** The full record, messages as written included. Each read is audited. */
  async detail(adminId: string, id: string): Promise<AdminDisputeDetail> {
    const row = await this.prisma.dispute.findUnique({ where: { id }, include: detailInclude });
    if (!row) throw notFound();
    await this.audit.record({
      actorId: adminId,
      action: 'dispute.read',
      entityType: 'Dispute',
      entityId: id,
    });
    return this.toDetail(row);
  }

  async saveNotes(adminId: string, id: string, notes: string): Promise<AdminDisputeDetail> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.dispute.updateMany({
        where: { id },
        data: { notes: notes === '' ? null : notes },
      });
      if (count === 0) throw notFound();
      await this.audit.record(
        { actorId: adminId, action: 'dispute.notes', entityType: 'Dispute', entityId: id },
        tx,
      );
    });
    return this.detail(adminId, id);
  }

  async resolve(
    adminId: string,
    id: string,
    input: DisputeResolveInput,
  ): Promise<AdminDisputeDetail> {
    const row = await this.prisma.dispute.findUnique({ where: { id }, include: detailInclude });
    if (!row) throw notFound();
    if (row.status !== 'OPEN') {
      throw new ConflictException({
        code: 'NOT_OPEN',
        message: 'This dispute is already resolved',
      });
    }

    const close = async (tx: Prisma.TransactionClient) => {
      const { count } = await tx.dispute.updateMany({
        where: { id, status: 'OPEN' },
        data: { status: 'RESOLVED', resolution: input.resolution, resolvedAt: new Date() },
      });
      if (count === 0) {
        throw new ConflictException({
          code: 'NOT_OPEN',
          message: 'This dispute is already resolved',
        });
      }
      await this.audit.record(
        {
          actorId: adminId,
          action: 'dispute.resolved',
          entityType: 'Dispute',
          entityId: id,
          details: { cancelBooking: input.cancelBooking },
        },
        tx,
      );
      await this.notifications.enqueue(
        tx,
        (['CLIENT', 'VENDOR'] as const).map((side) => ({
          recipientId: side === 'CLIENT' ? row.booking.clientId : row.booking.vendor.userId,
          template: 'dispute.resolved' as const,
          cause: id,
          data: { ...emailData(row, side), note: input.resolution },
        })),
      );
    };

    if (input.cancelBooking) {
      await this.bookings.cancelByAdmin(row.bookingId, adminId, input.resolution, close);
    } else {
      await this.prisma.$transaction(close);
      this.notifications.kick();
    }
    return this.detail(adminId, id);
  }

  private toDetail(row: DisputeRow): AdminDisputeDetail {
    const { booking } = row;
    const party = (userId: string | undefined) =>
      userId === booking.clientId ? ('CLIENT' as const) : ('VENDOR' as const);
    return {
      dispute: {
        id: row.id,
        category: row.category,
        reason: row.reason,
        status: row.status,
        openedBy: party(row.openedById),
        createdAt: row.createdAt.toISOString(),
        resolution: row.resolution,
        resolvedAt: row.resolvedAt?.toISOString() ?? null,
        notes: row.notes,
      },
      booking: {
        reference: booking.reference,
        status: booking.status,
        eventDate: toDay(booking.eventDate),
        venue: booking.venue,
        district: booking.district.name,
        packageTitle: (booking.packageSnapshot as PublicPackage).title,
        totalCents: booking.totalCents,
        depositCents: booking.depositCents,
        vendor: {
          slug: booking.vendor.slug,
          name: booking.vendor.displayName,
          email: booking.vendor.user.email,
          phone: booking.vendor.user.phone,
        },
        client: {
          name: booking.client.name,
          email: booking.client.email,
          phone: booking.client.phone,
        },
      },
      events: booking.events.map((event) => ({
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        by: !event.actor
          ? null
          : event.actor.id === booking.clientId
            ? 'CLIENT'
            : event.actor.id === booking.vendor.userId
              ? 'VENDOR'
              : 'ADMIN',
        note: event.note,
        at: event.createdAt.toISOString(),
      })),
      deposits: booking.deposits.map((item) => ({
        id: item.id,
        amountCents: item.amountCents,
        paidOn: toDay(item.paidOn),
        status: item.status,
        submittedAt: item.submittedAt.toISOString(),
      })),
      messages: booking.messages.map((item) => ({
        from: party(item.senderId),
        body: item.body,
        at: item.createdAt.toISOString(),
      })),
      canCancel: row.status === 'OPEN' && OPEN_BOOKING.has(booking.status),
      otherDisputes: booking.disputes.length - 1,
    };
  }
}

/** The usual booking email details, addressed to one side, for a dispute. */
function emailData(row: DisputeRow, to: 'CLIENT' | 'VENDOR'): BookingEmailData {
  const { booking } = row;
  return {
    reference: booking.reference,
    eventDate: toDay(booking.eventDate),
    vendorName: booking.vendor.displayName,
    clientName: booking.client.name,
    packageTitle: (booking.packageSnapshot as PublicPackage).title,
    path: `${to === 'CLIENT' ? '/account/bookings' : '/vendor/bookings'}/${booking.reference}`,
    depositCents: booking.depositCents,
  };
}
