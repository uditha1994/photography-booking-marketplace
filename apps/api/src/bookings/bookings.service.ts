import { randomInt } from 'node:crypto';
import type { Readable } from 'node:stream';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  addDays,
  availableActions,
  AVAILABILITY_DAYS_AHEAD,
  BOOKING_MIN_DAYS_AHEAD,
  BOOKING_RESPONSE_HOURS,
  BOOKING_STATUS_LABELS,
  BRAND,
  type BookingAction,
  type BookingDetail,
  type BookingList,
  type BookingParty,
  type BookingRequestInput,
  type BookingStatus,
  type BookingSummary,
  type BookingTransitionInput,
  CONTACT_VISIBLE_STATUSES,
  type DepositInput,
  DISPUTABLE_STATUSES,
  DISPUTE_WINDOW_DAYS,
  nextStatus,
  type PublicPackage,
  type SessionUser,
  todayInSriLanka,
} from '@pbm/shared';
import { FeatureFlagsService } from '../admin/feature-flags.service.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { BillingService } from '../billing/billing.service.js';
import { Prisma, type StoredFile } from '../generated/prisma/client.js';
import { type EmailRequest, NotificationsService } from '../notifications/notifications.service.js';
import type { BookingEmailData, EmailTemplate } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { requireApprovedVendor } from '../vendors/approved-vendor.js';
import { packageInclude, toPublicPackage, visiblePackage } from '../vendors/marketplace.service.js';

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const HOUR_MS = 60 * 60 * 1000;

const ADMIN_CANCELLABLE = new Set<BookingStatus>(['REQUESTED', 'ACCEPTED', 'CONFIRMED']);
const BRAND_NAME = BRAND.name;

const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'No such booking' });
const conflict = (code: string, message: string) => new ConflictException({ code, message });
const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Letters and digits that cannot be mistaken for one another when read aloud. */
const REFERENCE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const newReference = () =>
  `SB-${Array.from({ length: 6 }, () => REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)]).join('')}`;

/** Everything a booking page shows, with the reader's unread message count. */
const includeFor = (userId: string) =>
  ({
    vendor: { include: { user: true } },
    client: true,
    district: true,
    deposits: { orderBy: { submittedAt: 'asc' } },
    events: { orderBy: { createdAt: 'asc' }, include: { actor: { select: { id: true } } } },
    disputes: { orderBy: { createdAt: 'asc' } },
    _count: { select: { messages: { where: { readAt: null, senderId: { not: userId } } } } },
  }) as const satisfies Prisma.BookingInclude;

export type BookingRow = Prisma.BookingGetPayload<{ include: ReturnType<typeof includeFor> }>;

/** Which bookings a signed-in person may read, and on which side they stand. */
interface Viewer {
  party: BookingParty;
  where: Prisma.BookingWhereInput;
  userId: string;
}

/** A booking as another module may use it: who is in it and how to email them. */
export interface BookingAccess {
  id: string;
  reference: string;
  status: BookingStatus;
  party: BookingParty;
  viewerId: string;
  vendorId: string;
  /** YYYY-MM-DD */
  eventDate: string;
  packageTitle: string;
  clientName: string;
  /** When the booking was marked completed, if it was. */
  completedAt: Date | null;
  /** The other side's user id and the name the reader knows them by. */
  other: { userId: string; name: string };
  /** The reader's name, as the other side knows them. */
  viewerName: string;
  /** Email details addressed to the other side. */
  emailToOther: BookingEmailData;
}

/**
 * The booking lifecycle. Every status change goes through `move`, which writes the
 * event and any email in the same transaction and only succeeds if the booking still
 * has the status the caller expected to leave.
 */
@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly billing: BillingService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
    private readonly flags: FeatureFlagsService,
  ) {}

  async request(user: SessionUser, input: BookingRequestInput): Promise<BookingDetail> {
    if (!(await this.flags.isEnabled('CLIENT_BOOKINGS_OPEN'))) {
      throw conflict(
        'BOOKINGS_NOT_OPEN',
        'Booking opens soon. Save photographers to your shortlist in the meantime',
      );
    }
    const row = await this.prisma.package.findFirst({
      where: { id: input.packageId, ...visiblePackage, vendor: { status: 'APPROVED' } },
      include: {
        ...packageInclude,
        vendor: { include: { districts: { include: { district: true } }, baseDistrict: true } },
      },
    });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'No such package' });
    const { vendor } = row;

    const today = todayInSriLanka();
    if (
      input.eventDate < addDays(today, BOOKING_MIN_DAYS_AHEAD) ||
      input.eventDate > addDays(today, AVAILABILITY_DAYS_AHEAD)
    ) {
      throw new BadRequestException({
        code: 'DATE_OUT_OF_RANGE',
        message: 'Choose a day from tomorrow to two years ahead',
      });
    }

    const districts = [vendor.baseDistrict, ...vendor.districts.map((item) => item.district)];
    const district = districts.find((item) => item.code === input.district);
    if (!district) {
      throw new BadRequestException({
        code: 'OUTSIDE_SERVICE_AREA',
        message: `${vendor.displayName} works in ${districts.map((item) => item.name).join(', ')}`,
      });
    }

    if (!(await this.availability.isFree(vendor.id, toDate(input.eventDate)))) {
      throw conflict('DATE_UNAVAILABLE', `${vendor.displayName} is not free that day`);
    }

    const open = await this.prisma.booking.findFirst({
      where: {
        clientId: user.id,
        vendorId: vendor.id,
        eventDate: toDate(input.eventDate),
        status: { in: ['REQUESTED', 'ACCEPTED', 'CONFIRMED'] },
      },
    });
    if (open) {
      throw conflict(
        'ALREADY_REQUESTED',
        `You already have booking ${open.reference} with ${vendor.displayName} that day`,
      );
    }

    const snapshot: PublicPackage = toPublicPackage(row);
    for (let attempt = 0; ; attempt += 1) {
      try {
        const reference = await this.prisma.$transaction(async (tx) => {
          const commission = await this.billing.commissionFor(vendor.id, row.priceCents, tx);
          const expiresAt = new Date(Date.now() + BOOKING_RESPONSE_HOURS * HOUR_MS);
          const booking = await tx.booking.create({
            data: {
              reference: newReference(),
              clientId: user.id,
              vendorId: vendor.id,
              packageId: row.id,
              packageSnapshot: snapshot,
              eventDate: toDate(input.eventDate),
              districtId: district.id,
              venue: input.venue,
              clientNote: input.clientNote ?? null,
              totalCents: row.priceCents,
              depositCents: row.depositCents,
              commissionRateBps: commission.rateBps,
              commissionCents: commission.cents,
              expiresAt,
            },
          });
          await tx.bookingEvent.create({
            data: { bookingId: booking.id, toStatus: 'REQUESTED', actorId: user.id },
          });
          await this.notifications.enqueue(tx, [
            {
              recipientId: vendor.userId,
              template: 'booking.requested',
              cause: booking.id,
              data: {
                reference: booking.reference,
                eventDate: input.eventDate,
                vendorName: vendor.displayName,
                clientName: user.name,
                packageTitle: snapshot.title,
                path: `/vendor/bookings/${booking.reference}`,
                expiresAt: expiresAt.toISOString(),
              },
            },
          ]);
          return booking.reference;
        });
        this.notifications.kick();
        return this.get(user, reference);
      } catch (error) {
        // Two requests drew the same reference: draw again.
        if (isUniqueViolation(error) && attempt < 4) continue;
        throw error;
      }
    }
  }

  async list(user: SessionUser): Promise<BookingList> {
    const viewer = await this.viewer(user);
    await this.expireOverdue(viewer.where, viewer.userId);
    const rows = await this.prisma.booking.findMany({
      where: viewer.where,
      include: includeFor(viewer.userId),
      orderBy: [{ eventDate: 'asc' }, { createdAt: 'asc' }],
    });
    return { items: rows.map((row) => this.toSummary(row)) };
  }

  async get(user: SessionUser, reference: string): Promise<BookingDetail> {
    const viewer = await this.viewer(user);
    return this.toDetail(await this.load(viewer, reference), viewer.party);
  }

  /** For the messaging module: the booking if the user is in it, or not found. */
  async access(user: SessionUser, reference: string): Promise<BookingAccess> {
    const viewer = await this.viewer(user);
    const booking = await this.load(viewer, reference);
    const isClient = viewer.party === 'CLIENT';
    return {
      id: booking.id,
      reference: booking.reference,
      status: booking.status,
      party: viewer.party,
      viewerId: user.id,
      vendorId: booking.vendorId,
      eventDate: toDay(booking.eventDate),
      packageTitle: (booking.packageSnapshot as PublicPackage).title,
      clientName: booking.client.name,
      completedAt:
        booking.events.findLast((event) => event.toStatus === 'COMPLETED')?.createdAt ?? null,
      other: isClient
        ? { userId: booking.vendor.userId, name: booking.vendor.displayName }
        : { userId: booking.clientId, name: booking.client.name },
      viewerName: isClient ? booking.client.name : booking.vendor.displayName,
      emailToOther: this.emailData(booking, isClient ? 'VENDOR' : 'CLIENT'),
    };
  }

  async transition(
    user: SessionUser,
    reference: string,
    action: BookingAction,
    input: BookingTransitionInput,
  ): Promise<BookingDetail> {
    const viewer = await this.viewer(user);
    if (viewer.party === 'VENDOR') await requireApprovedVendor(this.prisma, user.id);
    const booking = await this.load(viewer, reference);

    const to = nextStatus(action, input.from, viewer.party);
    if (!to) {
      throw conflict(
        'INVALID_TRANSITION',
        `A booking that is ${BOOKING_STATUS_LABELS[input.from].toLowerCase()} cannot be changed that way`,
      );
    }
    if (booking.status !== input.from) throw this.statusChanged();

    if (
      action === 'accept' &&
      !(await this.availability.isFree(booking.vendorId, booking.eventDate))
    ) {
      throw conflict('DATE_UNAVAILABLE', 'That day is blocked in your calendar. Free it first');
    }
    if (action === 'confirm' && !booking.deposits.some((item) => item.status === 'SUBMITTED')) {
      throw conflict('DEPOSIT_REQUIRED', 'Confirm once the client has sent the deposit slip');
    }
    if (action === 'complete' && toDay(booking.eventDate) > todayInSriLanka()) {
      throw conflict('TOO_EARLY', 'A booking is completed on or after the event day');
    }

    // The other side hears about every change, except the client's own request.
    const recipient: BookingParty = viewer.party === 'CLIENT' ? 'VENDOR' : 'CLIENT';
    const actorName = viewer.party === 'CLIENT' ? booking.client.name : booking.vendor.displayName;
    const template = `booking.${to.toLowerCase()}` as EmailTemplate;

    try {
      await this.move(booking.id, input.from, to, user.id, input.note, async (tx, eventId) => {
        if (action === 'confirm') {
          await tx.depositRecord.updateMany({
            where: { bookingId: booking.id, status: 'SUBMITTED' },
            data: { status: 'CONFIRMED', decidedAt: new Date() },
          });
          await this.availability.holdForBooking(
            booking.vendorId,
            booking.eventDate,
            booking.id,
            tx,
          );
        }
        if (action === 'cancel' && input.from === 'CONFIRMED') {
          await this.availability.releaseBooking(booking.id, tx);
        }
        return [this.email(booking, recipient, template, eventId, { actorName, note: input.note })];
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('DATE_UNAVAILABLE', 'That day is already taken in your calendar');
      }
      throw error;
    }
    return this.get(user, reference);
  }

  /** The client's record of a bank transfer. It does not change the booking's status. */
  async submitDeposit(
    user: SessionUser,
    reference: string,
    input: DepositInput,
    slip: Buffer | undefined,
  ): Promise<BookingDetail> {
    const booking = await this.load(await this.viewer(user), reference);
    if (booking.status !== 'ACCEPTED') {
      throw conflict('DEPOSIT_NOT_DUE', 'A deposit is sent once the photographer accepts');
    }
    if (booking.deposits.some((item) => item.status === 'SUBMITTED')) {
      throw conflict('DEPOSIT_PENDING', 'Your last slip is still waiting for the photographer');
    }
    if (input.amountCents > booking.totalCents) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'The amount is more than the whole package',
      });
    }
    if (input.paidOn > todayInSriLanka()) {
      throw new BadRequestException({
        code: 'DATE_OUT_OF_RANGE',
        message: 'The payment date cannot be in the future',
      });
    }

    const file = await this.storage.saveImage(user.id, 'DEPOSIT_SLIP', slip);
    try {
      await this.prisma.$transaction(async (tx) => {
        const deposit = await tx.depositRecord.create({
          data: {
            bookingId: booking.id,
            amountCents: input.amountCents,
            paidOn: toDate(input.paidOn),
            slipFileId: file.id,
          },
        });
        await this.notifications.enqueue(tx, [
          this.email(booking, 'VENDOR', 'deposit.submitted', deposit.id, {
            amountCents: input.amountCents,
          }),
        ]);
      });
    } catch (error) {
      await this.storage.remove(file);
      throw error;
    }
    this.notifications.kick();
    return this.get(user, reference);
  }

  /** The vendor did not receive the money. The client can send another slip. */
  async rejectDeposit(
    user: SessionUser,
    reference: string,
    depositId: string,
  ): Promise<BookingDetail> {
    await requireApprovedVendor(this.prisma, user.id);
    const booking = await this.load(await this.viewer(user), reference);
    const deposit = booking.deposits.find((item) => item.id === depositId);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.depositRecord.updateMany({
        where: {
          id: depositId,
          bookingId: booking.id,
          status: 'SUBMITTED',
          booking: { status: 'ACCEPTED' },
        },
        data: { status: 'REJECTED', decidedAt: new Date() },
      });
      if (count === 0 || !deposit) {
        throw conflict('DEPOSIT_NOT_PENDING', 'This slip is not waiting for you');
      }
      await this.notifications.enqueue(tx, [
        this.email(booking, 'CLIENT', 'deposit.rejected', depositId, {
          amountCents: deposit.amountCents,
        }),
      ]);
    });
    this.notifications.kick();
    return this.get(user, reference);
  }

  /**
   * An admin cancels a booking, usually to settle a dispute. Both sides are told,
   * a held date is freed, and `alsoInside` runs in the same transaction.
   */
  async cancelByAdmin(
    bookingId: string,
    adminId: string,
    note: string,
    alsoInside: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    const booking = await this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: includeFor(adminId),
    });
    if (!ADMIN_CANCELLABLE.has(booking.status)) {
      throw conflict('INVALID_TRANSITION', 'Only an open booking can be cancelled');
    }
    await this.move(booking.id, booking.status, 'CANCELLED', adminId, note, async (tx, eventId) => {
      if (booking.status === 'CONFIRMED') await this.availability.releaseBooking(booking.id, tx);
      await alsoInside(tx);
      return (['CLIENT', 'VENDOR'] as const).map((side) =>
        this.email(booking, side, 'booking.cancelled', eventId, {
          actorName: BRAND_NAME,
          note,
        }),
      );
    });
  }

  /** A slip, for either side of its booking and nobody else. */
  async openSlip(
    user: SessionUser,
    reference: string,
    depositId: string,
  ): Promise<{ file: StoredFile; body: Readable }> {
    const booking = await this.load(await this.viewer(user), reference);
    const deposit = await this.prisma.depositRecord.findFirst({
      where: { id: depositId, bookingId: booking.id },
      include: { slipFile: true },
    });
    if (!deposit) throw new NotFoundException({ code: 'NOT_FOUND', message: 'No such slip' });
    return { file: deposit.slipFile, body: await this.storage.read(deposit.slipFile) };
  }

  /**
   * Changes the status only if it is still `from`, records who did it, and adds the
   * emails the change causes, all in one transaction.
   */
  private async move(
    bookingId: string,
    from: BookingStatus,
    to: BookingStatus,
    actorId: string | null,
    note: string | undefined,
    sideEffects: (tx: Prisma.TransactionClient, eventId: string) => Promise<EmailRequest[]>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id: bookingId, status: from },
        data: { status: to },
      });
      if (count === 0) throw this.statusChanged();
      const event = await tx.bookingEvent.create({
        data: { bookingId, fromStatus: from, toStatus: to, actorId, note: note ?? null },
      });
      await this.notifications.enqueue(tx, await sideEffects(tx, event.id));
    });
    this.notifications.kick();
  }

  /**
   * Requests past their deadline become EXPIRED when anyone next reads them, so no
   * timer or queue is needed. Each one is moved on its own with the status guard.
   */
  private async expireOverdue(where: Prisma.BookingWhereInput, userId: string): Promise<void> {
    const overdue = await this.prisma.booking.findMany({
      where: { AND: [where, { status: 'REQUESTED', expiresAt: { lte: new Date() } }] },
      include: includeFor(userId),
    });
    for (const booking of overdue) {
      try {
        await this.move(booking.id, 'REQUESTED', 'EXPIRED', null, undefined, async (_, eventId) => [
          this.email(booking, 'CLIENT', 'booking.expired', eventId),
        ]);
      } catch (error) {
        // Someone answered it in the meantime, which is fine.
        if (!(error instanceof ConflictException)) throw error;
      }
    }
  }

  private async load(viewer: Viewer, reference: string): Promise<BookingRow> {
    const where = { AND: [viewer.where, { reference }] };
    await this.expireOverdue(where, viewer.userId);
    const booking = await this.prisma.booking.findFirst({
      where,
      include: includeFor(viewer.userId),
    });
    if (!booking) throw notFound();
    return booking;
  }

  private async viewer(user: SessionUser): Promise<Viewer> {
    if (user.role === 'CLIENT') {
      return { party: 'CLIENT', where: { clientId: user.id }, userId: user.id };
    }
    return { party: 'VENDOR', where: { vendor: { userId: user.id } }, userId: user.id };
  }

  private statusChanged() {
    return conflict('STATUS_CHANGED', 'This booking changed since you opened it. Reload to see it');
  }

  /** The details every email about this booking carries, addressed to one side. */
  private emailData(booking: BookingRow, to: BookingParty): BookingEmailData {
    const base = to === 'CLIENT' ? '/account/bookings' : '/vendor/bookings';
    return {
      reference: booking.reference,
      eventDate: toDay(booking.eventDate),
      vendorName: booking.vendor.displayName,
      clientName: booking.client.name,
      packageTitle: (booking.packageSnapshot as PublicPackage).title,
      path: `${base}/${booking.reference}`,
      depositCents: booking.depositCents,
    };
  }

  private email(
    booking: BookingRow,
    to: BookingParty,
    template: EmailTemplate,
    cause: string,
    extra: Partial<BookingEmailData> = {},
  ): EmailRequest {
    return {
      recipientId: to === 'CLIENT' ? booking.clientId : booking.vendor.userId,
      template,
      cause,
      data: { ...this.emailData(booking, to), ...extra },
    };
  }

  private toSummary(row: BookingRow): BookingSummary {
    const snapshot = row.packageSnapshot as PublicPackage;
    return {
      reference: row.reference,
      status: row.status,
      eventDate: toDay(row.eventDate),
      vendor: { slug: row.vendor.slug, displayName: row.vendor.displayName },
      clientName: row.client.name,
      packageTitle: snapshot.title,
      totalCents: row.totalCents,
      depositCents: row.depositCents,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      unreadMessages: row._count.messages,
      depositSubmitted: row.deposits.some((item) => item.status === 'SUBMITTED'),
    };
  }

  private toDetail(row: BookingRow, party: BookingParty): BookingDetail {
    const pending = row.deposits.some((item) => item.status === 'SUBMITTED');
    const eventPassed = toDay(row.eventDate) <= todayInSriLanka();
    const actions = availableActions(row.status, party).filter(
      (action) => (action !== 'confirm' || pending) && (action !== 'complete' || eventPassed),
    );
    const contactVisible = CONTACT_VISIBLE_STATUSES.includes(row.status);
    const other =
      party === 'CLIENT'
        ? {
            name: row.vendor.displayName,
            email: row.vendor.user.email,
            phone: row.vendor.user.phone,
          }
        : { name: row.client.name, email: row.client.email, phone: row.client.phone };

    return {
      ...this.toSummary(row),
      viewer: party,
      district: { code: row.district.code, name: row.district.name },
      venue: row.venue,
      clientNote: row.clientNote,
      package: row.packageSnapshot as PublicPackage,
      contact: contactVisible ? other : null,
      deposits: row.deposits.map((item) => ({
        id: item.id,
        amountCents: item.amountCents,
        paidOn: toDay(item.paidOn),
        status: item.status,
        submittedAt: item.submittedAt.toISOString(),
      })),
      events: row.events.map((event) => ({
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        by: !event.actor
          ? null
          : event.actor.id === row.clientId
            ? 'CLIENT'
            : event.actor.id === row.vendor.userId
              ? 'VENDOR'
              : 'ADMIN',
        note: event.note,
        at: event.createdAt.toISOString(),
      })),
      actions,
      canSubmitDeposit: party === 'CLIENT' && row.status === 'ACCEPTED' && !pending,
      disputes: row.disputes.map((item) => ({
        id: item.id,
        category: item.category,
        reason: item.reason,
        status: item.status,
        openedBy: item.openedById === row.clientId ? 'CLIENT' : 'VENDOR',
        createdAt: item.createdAt.toISOString(),
        resolution: item.resolution,
        resolvedAt: item.resolvedAt?.toISOString() ?? null,
      })),
      canDispute: canDispute(row),
    };
  }
}

/**
 * A problem can be reported once something was agreed, until two months after the
 * event, and while no other report on the booking is open.
 */
export function canDispute(
  row: { status: BookingStatus; eventDate: Date; disputes: { status: 'OPEN' | 'RESOLVED' }[] },
  today: string = todayInSriLanka(),
): boolean {
  return (
    DISPUTABLE_STATUSES.includes(row.status) &&
    today <= addDays(toDay(row.eventDate), DISPUTE_WINDOW_DAYS) &&
    !row.disputes.some((item) => item.status === 'OPEN')
  );
}
