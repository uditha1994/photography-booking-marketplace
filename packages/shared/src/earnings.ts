import { z } from 'zod';

/** One calendar month of a vendor's bookings, by event date. */
export const EarningsMonth = z.object({
  /** YYYY-MM */
  month: z.string().regex(/^\d{4}-\d{2}$/),
  bookings: z.number().int(),
  /** Confirmed and completed bookings with an event in the month. */
  bookedCents: z.number().int(),
});
export type EarningsMonth = z.infer<typeof EarningsMonth>;

/**
 * What a vendor has booked through the platform. The platform holds no money:
 * deposits are paid to the vendor directly and the rest on the day.
 */
export const EarningsSummary = z.object({
  upcoming: z.object({
    bookings: z.number().int(),
    totalCents: z.number().int(),
    depositsReceivedCents: z.number().int(),
    /** Still to be paid on the day. */
    balanceDueCents: z.number().int(),
  }),
  completed: z.object({ bookings: z.number().int(), totalCents: z.number().int() }),
  /** From five months back to six months ahead, oldest first. */
  months: z.array(EarningsMonth),
  /** Requests in the last 90 days. */
  requests: z.object({
    received: z.number().int(),
    answered: z.number().int(),
    expired: z.number().int(),
    /** Answered out of answered and expired, in basis points. Null with none yet. */
    responseRateBps: z.number().int().nullable(),
    /** Median time from request to answer. Null with none yet. */
    medianResponseMinutes: z.number().int().nullable(),
  }),
});
export type EarningsSummary = z.infer<typeof EarningsSummary>;

/** Months from `from` (YYYY-MM), `count` long. */
export function monthRange(from: string, count: number): string[] {
  const [year, month] = from.split('-').map(Number) as [number, number];
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 + index, 1));
    return date.toISOString().slice(0, 7);
  });
}

/** The median of a list of numbers, or null when it is empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}
