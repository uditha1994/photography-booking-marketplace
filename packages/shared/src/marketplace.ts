import { z } from 'zod';
import { IsoDate } from './availability.js';
import { Language } from './enums.js';
import { RatingBrief, VendorReviews } from './reviews.js';

export const LISTING_PAGE_SIZE = 12;

/**
 * Relevance is the default and price is never the default. Relevance weighs how
 * much a vendor offers in the category and how recently they updated it, until
 * bookings and reviews exist to weigh.
 */
export const ListingSort = z.enum(['relevance', 'price-low', 'price-high']);
export type ListingSort = z.infer<typeof ListingSort>;

const flag = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

/** Filters for one category. Every field arrives as a query string. */
export const ListingQuery = z.object({
  district: z.string().trim().min(1).optional(),
  date: IsoDate.optional(),
  service: z.string().trim().min(1).optional(),
  language: Language.optional(),
  femaleLed: flag,
  drone: flag,
  sort: ListingSort.default('relevance'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type ListingQuery = z.input<typeof ListingQuery>;
export type ParsedListingQuery = z.output<typeof ListingQuery>;

/**
 * What a card says about price. With one package the price is shown with that
 * package's name. With more, the range from the cheapest to the dearest. Never a
 * bare lowest figure.
 */
export const PackageSpread = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('single'),
    packageId: z.uuid(),
    title: z.string(),
    priceCents: z.number().int(),
  }),
  z.object({
    kind: z.literal('range'),
    count: z.number().int().min(2),
    lowCents: z.number().int(),
    highCents: z.number().int(),
  }),
]);
export type PackageSpread = z.infer<typeof PackageSpread>;

export const Photo = z.object({ url: z.string(), altText: z.string() });
export type Photo = z.infer<typeof Photo>;

export const ListingCard = z.object({
  slug: z.string(),
  displayName: z.string(),
  baseDistrict: z.string(),
  languages: z.array(Language),
  teamSize: z.number().int(),
  femaleLed: z.boolean(),
  droneLicensed: z.boolean(),
  cover: Photo.nullable(),
  services: z.array(z.string()),
  packages: PackageSpread,
  rating: RatingBrief,
  /** Bookings completed through the platform. */
  completedBookings: z.number().int(),
});
export type ListingCard = z.infer<typeof ListingCard>;

export const ListingPage = z.object({
  category: z.object({ slug: z.string(), name: z.string() }),
  district: z.object({ code: z.string(), name: z.string() }).nullable(),
  items: z.array(ListingCard),
  total: z.number().int(),
  page: z.number().int(),
  pageCount: z.number().int(),
});
export type ListingPage = z.infer<typeof ListingPage>;

export const PublicPackage = z.object({
  id: z.uuid(),
  service: z.object({ slug: z.string(), name: z.string() }),
  category: z.object({ slug: z.string(), name: z.string() }),
  title: z.string(),
  description: z.string().nullable(),
  priceCents: z.number().int(),
  depositCents: z.number().int(),
  attributes: z.record(z.string(), z.union([z.number(), z.boolean()])),
});
export type PublicPackage = z.infer<typeof PublicPackage>;

/** A vendor as a signed-out visitor sees them. No contact details. */
export const PublicVendor = z.object({
  slug: z.string(),
  displayName: z.string(),
  bio: z.string(),
  vendorType: z.object({ code: z.string(), labelSingular: z.string() }),
  baseDistrict: z.object({ code: z.string(), name: z.string() }),
  serviceDistricts: z.array(z.object({ code: z.string(), name: z.string() })),
  travelRadiusKm: z.number().int(),
  languages: z.array(Language),
  teamSize: z.number().int(),
  femaleLed: z.boolean(),
  droneLicensed: z.boolean(),
  memberSince: z.iso.datetime(),
  portfolio: z.array(Photo.extend({ category: z.string() })),
  packages: z.array(PublicPackage),
  reviews: VendorReviews,
  completedBookings: z.number().int(),
});
export type PublicVendor = z.infer<typeof PublicVendor>;

export const PublicPackageDetail = z.object({
  vendor: z.object({ slug: z.string(), displayName: z.string(), baseDistrict: z.string() }),
  package: PublicPackage,
});
export type PublicPackageDetail = z.infer<typeof PublicPackageDetail>;

/** The vendor profiles a search engine should know about. */
export const SitemapVendors = z.object({
  items: z.array(z.object({ slug: z.string(), updatedAt: z.iso.datetime() })),
});
export type SitemapVendors = z.infer<typeof SitemapVendors>;

/** Whether a vendor is free on one date. */
export const DateCheck = z.object({ date: IsoDate, available: z.boolean() });
export type DateCheck = z.infer<typeof DateCheck>;

export const ShortlistEntry = ListingCard.omit({ packages: true }).extend({
  packageCount: z.number().int(),
});
export type ShortlistEntry = z.infer<typeof ShortlistEntry>;

export const Shortlist = z.object({ items: z.array(ShortlistEntry) });
export type Shortlist = z.infer<typeof Shortlist>;

/** Builds the price line of a card, keeping the rule in one place. */
export function spreadPackages(
  packages: { id: string; title: string; priceCents: number }[],
): PackageSpread | null {
  if (packages.length === 0) return null;
  const [only] = packages;
  if (packages.length === 1 && only) {
    return { kind: 'single', packageId: only.id, title: only.title, priceCents: only.priceCents };
  }
  const prices = packages.map((item) => item.priceCents);
  return {
    kind: 'range',
    count: packages.length,
    lowCents: Math.min(...prices),
    highCents: Math.max(...prices),
  };
}
