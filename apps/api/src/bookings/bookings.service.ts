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
  type BookingAction,
  type BookingDetail,
  type BookingList,
  type BookingParty,
  type BookingRequestInput,
  type BookingSummary,
  type BookingTransitionInput,
  CONTACT_VISIBLE_STATUSES,
  type DepositInput,
  nextStatus,
  type PublicPackage,
  type SessionUser,
  todayInSriLanka,
} from '@pbm/shared';
import { AvailabilityService } from '../availability/availability.service.js';
import { BillingService } from '../billing/billing.service.js';
import { Prisma, type StoredFile } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { requireApprovedVendor } from '../vendors/approved-vendor.js';
import { packageInclude, toPublicPackage, visiblePackage } from '../vendors/marketplace.service.js';

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const HOUR_MS = 60 * 60 * 1000;

const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'No such booking' });
const conflict = (code: string, message: string) => new ConflictException({ code, message });
const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Letters and digits that cannot be mistaken for one another when read aloud. */
const REFERENCE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const newReference = () =>
  `SB-${Array.from({ length: 6 }, () => REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)]).join('')}`;

const bookingInclude = {
  vendor: { include: { user: true } },
  client: true,
  district: true,
  deposits: { orderBy: { submittedAt: 'asc' } },
  events: { orderBy: { createdAt: 'asc' }, include: { actor: { select: { id: true } } } },
} as const satisfies Prisma.BookingInclude;

type BookingRow = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

/** Which bookings a signed-in person may read, and on which side they stand. */
interface Viewer {
  party: BookingParty;
  where: Prisma.BookingWhereInput;
  userId: string;
}

/**
 * The booking lifecycle. Every status change goes through `move`, which writes the
 * event in the same transaction and only succeeds if the booking still has the
 * status the caller expected to leave.
 */
@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly billing: BillingService,
    private readonly storage: StorageService,
  ) {}

  async request(user: SessionUser, input: BookingRequestInput): Promise<BookingDetail> {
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

    if (!(await this.availability.isFree(vendor.id, toDate(input.eventDate))))
      throw conflict('DATE_UNAVAILABLE', `${vendor.displayName} is not free that day`);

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
              expiresAt: new Date(Date.now() + BOOKING_RESPONSE_HOURS * HOUR_MS),
            },
          });
          await tx.bookingEvent.create({
            data: { bookingId: booking.id, toStatus: 'REQUESTED', actorId: user.id },
          });
          return booking.reference;
        });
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
    await this.expireOverdue(viewer.where);
    const rows = await this.prisma.booking.findMany({
      where: viewer.where,
      include: bookingInclude,
      orderBy: [{ eventDate: 'asc' }, { createdAt: 'asc' }],
    });
    return { items: rows.map((row) => this.toSummary(row)) };
  }

  async get(user: SessionUser, reference: string): Promise<BookingDetail> {
    const viewer = await this.viewer(user);
    return this.toDetail(await this.load(viewer, reference), viewer.party);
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

    if (action === 'accept') {
      if (!(await this.availability.isFree(booking.vendorId, booking.eventDate))) {
        throw conflict('DATE_UNAVAILABLE', 'That day is blocked in your calendar. Free it first');
      }
    }
    if (action === 'confirm' && !booking.deposits.some((item) => item.status === 'SUBMITTED')) {
      throw conflict('DEPOSIT_REQUIRED', 'Confirm once the client has sent the deposit slip');
    }
    if (action === 'complete' && toDay(booking.eventDate) > todayInSriLanka()) {
      throw conflict('TOO_EARLY', 'A booking is completed on or after the event day');
    }

    try {
      await this.move(booking, input.from, to, user.id, input.note, async (tx) => {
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
      await this.prisma.depositRecord.create({
        data: {
          bookingId: booking.id,
          amountCents: input.amountCents,
          paidOn: toDate(input.paidOn),
          slipFileId: file.id,
        },
      });
    } catch (error) {
      await this.storage.remove(file);
      throw error;
    }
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
    const { count } = await this.prisma.depositRecord.updateMany({
      where: {
        id: depositId,
        bookingId: booking.id,
        status: 'SUBMITTED',
        booking: { status: 'ACCEPTED' },
      },
      data: { status: 'REJECTED', decidedAt: new Date() },
    });
    if (count === 0) throw conflict('DEPOSIT_NOT_PENDING', 'This slip is not waiting for you');
    return this.get(user, reference);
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

  /** Changes the status only if it is still `from`, and records who did it. */
  private async move(
    booking: BookingRow,
    from: BookingRow['status'],
    to: BookingRow['status'],
    actorId: string | null,
    note: string | undefined,
    sideEffects?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id: booking.id, status: from },
        data: { status: to },
      });
      if (count === 0) throw this.statusChanged();
      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: from,
          toStatus: to,
          actorId,
          note: note ?? null,
        },
      });
      await sideEffects?.(tx);
    });
  }

  /**
   * Requests past their deadline become EXPIRED when anyone next reads them, so no
   * timer or queue is needed. Each one is moved on its own with the status guard.
   */
  private async expireOverdue(where: Prisma.BookingWhereInput): Promise<void> {
    const overdue = await this.prisma.booking.findMany({
      where: { AND: [where, { status: 'REQUESTED', expiresAt: { lte: new Date() } }] },
      include: bookingInclude,
    });
    for (const booking of overdue) {
      try {
        await this.move(booking, 'REQUESTED', 'EXPIRED', null, undefined);
      } catch (error) {
        // Someone answered it in the meantime, which is fine.
        if (!(error instanceof ConflictException)) throw error;
      }
    }
  }

  private async load(viewer: Viewer, reference: string): Promise<BookingRow> {
    const where = { AND: [viewer.where, { reference }] };
    await this.expireOverdue(where);
    const booking = await this.prisma.booking.findFirst({ where, include: bookingInclude });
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
        by: event.actor ? (event.actor.id === row.clientId ? 'CLIENT' : 'VENDOR') : null,
        note: event.note,
        at: event.createdAt.toISOString(),
      })),
      actions,
      canSubmitDeposit: party === 'CLIENT' && row.status === 'ACCEPTED' && !pending,
    };
  }
}
