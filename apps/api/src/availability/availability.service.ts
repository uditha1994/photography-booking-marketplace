import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import {
  addDays,
  AVAILABILITY_DAYS_AHEAD,
  type AvailabilityList,
  type AvailabilityRange,
  todayInSriLanka,
  type UnavailableDay,
} from '@pbm/shared';
import type { AvailabilityBlock } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { requireApprovedVendor } from '../vendors/approved-vendor.js';

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

function toUnavailableDay(block: AvailabilityBlock): UnavailableDay {
  return {
    date: toDay(block.date),
    reason: block.bookingId ? 'BOOKED' : 'BLOCKED',
    note: block.bookingId ? null : block.note,
  };
}

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, range: AvailabilityRange): Promise<AvailabilityList> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const blocks = await this.prisma.availabilityBlock.findMany({
      where: { vendorId: vendor.id, date: { gte: toDate(range.from), lte: toDate(range.to) } },
      orderBy: { date: 'asc' },
    });
    return { ...range, items: blocks.map(toUnavailableDay) };
  }

  /** Marks a day unavailable. Blocking a day twice keeps one block. */
  async block(userId: string, day: string, note?: string): Promise<UnavailableDay> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    this.requireBookableDay(day);
    const where = { vendorId_date: { vendorId: vendor.id, date: toDate(day) } };
    const existing = await this.prisma.availabilityBlock.findUnique({ where });
    if (existing?.bookingId) return toUnavailableDay(existing);

    const block = await this.prisma.availabilityBlock.upsert({
      where,
      create: { vendorId: vendor.id, date: toDate(day), note: note || null },
      update: { note: note || null },
    });
    return toUnavailableDay(block);
  }

  /** Frees a day the vendor blocked. A booked day stays booked. */
  async unblock(userId: string, day: string): Promise<void> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const block = await this.prisma.availabilityBlock.findUnique({
      where: { vendorId_date: { vendorId: vendor.id, date: toDate(day) } },
    });
    if (!block) return;
    if (block.bookingId) {
      throw new ConflictException({
        code: 'DATE_BOOKED',
        message: 'This day has a confirmed booking',
      });
    }
    await this.prisma.availabilityBlock.delete({ where: { id: block.id } });
  }

  private requireBookableDay(day: string): void {
    const today = todayInSriLanka();
    if (day < today || day > addDays(today, AVAILABILITY_DAYS_AHEAD)) {
      throw new BadRequestException({
        code: 'DATE_OUT_OF_RANGE',
        message: 'Choose a day from today to two years ahead',
      });
    }
  }
}
