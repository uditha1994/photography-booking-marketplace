import { z } from 'zod';

/** Dates are calendar days in Sri Lanka, written YYYY-MM-DD. */
export const TIME_ZONE = 'Asia/Colombo';
export const IsoDate = z.iso.date('Use a date written as YYYY-MM-DD');

/** How far ahead a vendor can block a day. */
export const AVAILABILITY_DAYS_AHEAD = 730;
/** The longest range one availability request returns. */
export const AVAILABILITY_MAX_RANGE_DAYS = 400;

/** Today's date in Sri Lanka. */
export function todayInSriLanka(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export const AvailabilityRange = z
  .object({ from: IsoDate, to: IsoDate })
  .refine((range) => range.from <= range.to, { path: ['to'], message: 'End after the start' })
  .refine((range) => addDays(range.from, AVAILABILITY_MAX_RANGE_DAYS) >= range.to, {
    path: ['to'],
    message: `Ask for at most ${AVAILABILITY_MAX_RANGE_DAYS} days at a time`,
  });
export type AvailabilityRange = z.infer<typeof AvailabilityRange>;

export const BlockDateInput = z.object({ note: z.string().trim().max(120).optional() });
export type BlockDateInput = z.infer<typeof BlockDateInput>;

export const UnavailableDay = z.object({
  date: IsoDate,
  /** BLOCKED by the vendor, or BOOKED by a confirmed booking. */
  reason: z.enum(['BLOCKED', 'BOOKED']),
  note: z.string().nullable(),
});
export type UnavailableDay = z.infer<typeof UnavailableDay>;

export const AvailabilityList = z.object({
  from: IsoDate,
  to: IsoDate,
  items: z.array(UnavailableDay),
});
export type AvailabilityList = z.infer<typeof AvailabilityList>;
