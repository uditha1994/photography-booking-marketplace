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
