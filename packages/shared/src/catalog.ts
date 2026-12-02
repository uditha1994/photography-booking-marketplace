import { z } from 'zod';
import { BookingMode } from './enums.js';

export const ServiceSummary = z.object({ slug: z.string(), name: z.string() });

export const CategorySummary = z.object({
  slug: z.string(),
  name: z.string(),
  bookingMode: BookingMode,
  services: z.array(ServiceSummary),
});
export type CategorySummary = z.infer<typeof CategorySummary>;

export const CategoryList = z.object({
  vendorType: z.object({ code: z.string(), labelSingular: z.string(), labelPlural: z.string() }),
  items: z.array(CategorySummary),
});
export type CategoryList = z.infer<typeof CategoryList>;

export const District = z.object({ code: z.string(), name: z.string(), province: z.string() });
export type District = z.infer<typeof District>;

export const DistrictList = z.object({ items: z.array(District) });
export type DistrictList = z.infer<typeof DistrictList>;
