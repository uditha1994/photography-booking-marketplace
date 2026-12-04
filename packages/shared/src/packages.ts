import { z } from 'zod';

/** Rs 10,000,000. Anything above is almost certainly a typing mistake. */
export const MAX_PACKAGE_PRICE_CENTS = 1_000_000_000;

export const PackageStatus = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export type PackageStatus = z.infer<typeof PackageStatus>;

/**
 * A package as the vendor writes it. Attributes are checked by the API against
 * the attribute set and required keys of the chosen service.
 */
export const PackageInput = z
  .object({
    service: z.string().trim().min(1, 'Choose what this package is for'),
    title: z.string().trim().min(3, 'Give the package a name').max(80),
    description: z.string().trim().max(1000).optional(),
    priceCents: z
      .number()
      .int()
      .positive('Enter a price')
      .max(MAX_PACKAGE_PRICE_CENTS, 'Enter a price below Rs 10,000,000'),
    depositCents: z.number().int().min(0, 'Enter a deposit of zero or more'),
    attributes: z.record(z.string(), z.unknown()),
  })
  .refine((input) => input.depositCents <= input.priceCents, {
    path: ['depositCents'],
    message: 'The deposit cannot be more than the price',
  });
export type PackageInput = z.infer<typeof PackageInput>;

export const VendorPackage = z.object({
  id: z.uuid(),
  service: z.object({ slug: z.string(), name: z.string() }),
  category: z.object({ slug: z.string(), name: z.string() }),
  title: z.string(),
  description: z.string().nullable(),
  priceCents: z.number().int(),
  depositCents: z.number().int(),
  attributes: z.record(z.string(), z.union([z.number(), z.boolean()])),
  status: PackageStatus,
  updatedAt: z.iso.datetime(),
});
export type VendorPackage = z.infer<typeof VendorPackage>;

export const VendorPackageList = z.object({ items: z.array(VendorPackage) });
export type VendorPackageList = z.infer<typeof VendorPackageList>;

/** What a vendor may build packages for, with each service's own rules. */
export const PackageOptions = z.object({
  attributeSet: z.string(),
  categories: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      services: z.array(
        z.object({
          slug: z.string(),
          name: z.string(),
          minPriceCents: z.number().int().nullable(),
          requiredAttributes: z.array(z.string()),
        }),
      ),
    }),
  ),
});
export type PackageOptions = z.infer<typeof PackageOptions>;

const rupees = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 2 });

/** Rs 28,000 from 2800000 cents. */
export function formatRupees(cents: number): string {
  return `Rs ${rupees.format(cents / 100)}`;
}
