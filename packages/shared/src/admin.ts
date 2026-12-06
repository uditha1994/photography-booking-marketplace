import { BookingMode } from './enums.js';
import { MAX_PACKAGE_PRICE_CENTS } from './packages.js';
import { z } from 'zod';

export const FeatureFlag = z.object({
  key: z.string(),
  enabled: z.boolean(),
  description: z.string(),
});
export type FeatureFlag = z.infer<typeof FeatureFlag>;

export const FeatureFlagList = z.object({ items: z.array(FeatureFlag) });
export type FeatureFlagList = z.infer<typeof FeatureFlagList>;

/** Flags the code reads. Each is seeded with its description. */
export const FeatureFlagKey = z.enum(['BILLING_ENABLED', 'CLIENT_BOOKINGS_OPEN']);
export type FeatureFlagKey = z.infer<typeof FeatureFlagKey>;

export const FeatureFlagUpdate = z.object({ enabled: z.boolean() });
export type FeatureFlagUpdate = z.infer<typeof FeatureFlagUpdate>;

/** The flags signed-out pages need. */
export const PublicFlags = z.object({ clientBookingsOpen: z.boolean() });
export type PublicFlags = z.infer<typeof PublicFlags>;

const Rate = z.object({
  part: z.number().int(),
  whole: z.number().int(),
  /** part out of whole in basis points, or null when whole is zero. */
  rateBps: z.number().int().nullable(),
});
export type Rate = z.infer<typeof Rate>;

/** The launch measures, read from the live tables. */
export const AdminMetrics = z.object({
  supply: z.object({
    approvedVendors: z.number().int(),
    withPublishedPackage: z.number().int(),
    pendingApplications: z.number().int(),
  }),
  /** Requests by the week they were made, Monday first, oldest week first. */
  requestsByWeek: z.array(
    z.object({ week: z.iso.date(), requests: z.number().int(), confirmed: z.number().int() }),
  ),
  /** Of requests in the last 30 days that were answered or expired. */
  answeredInTime: Rate,
  /** Of requests in the last 90 days that are no longer open. */
  reachedConfirmed: Rate,
  /** Of completed bookings, those with a review. */
  reviewed: Rate,
  /**
   * Of closed requests in the last 90 days that never reached confirmed, those whose
   * messages tried to share contact details: a sign the booking left the platform.
   */
  leftAfterContact: Rate,
  openDisputes: z.number().int(),
});
export type AdminMetrics = z.infer<typeof AdminMetrics>;

/** part out of whole in basis points, or null when whole is zero. */
export function rate(part: number, whole: number): Rate {
  return { part, whole, rateBps: whole === 0 ? null : Math.round((part * 10_000) / whole) };
}

/** The Monday on or before a YYYY-MM-DD date. */
export function weekStart(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
  return value.toISOString().slice(0, 10);
}

const AdminService = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  isOpen: z.boolean(),
  minPriceCents: z.number().int().nullable(),
});

export const AdminCategory = AdminService.extend({
  vendorType: z.string(),
  bookingMode: BookingMode,
  services: z.array(AdminService),
});
export type AdminCategory = z.infer<typeof AdminCategory>;

export const AdminCategoryList = z.object({ items: z.array(AdminCategory) });
export type AdminCategoryList = z.infer<typeof AdminCategoryList>;

/**
 * Opens or closes a category or service, or sets its minimum price. A service
 * with no minimum of its own uses its category's.
 */
export const CategoryUpdate = z
  .object({
    isOpen: z.boolean().optional(),
    minPriceCents: z.number().int().positive().max(MAX_PACKAGE_PRICE_CENTS).nullable().optional(),
  })
  .refine((update) => update.isOpen !== undefined || update.minPriceCents !== undefined, {
    message: 'Change at least one setting',
  });
export type CategoryUpdate = z.infer<typeof CategoryUpdate>;
