import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type DateCheck,
  Language,
  LISTING_PAGE_SIZE,
  type ListingCard,
  type ListingPage,
  type ParsedListingQuery,
  type Photo,
  type PublicPackage,
  type PublicPackageDetail,
  type PublicVendor,
  type SitemapVendors,
  spreadPackages,
} from '@pbm/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReviewsService, type VendorTrust } from '../reviews/reviews.service.js';
import { StorageService } from '../storage/storage.service.js';

const notFound = (what: string) => new NotFoundException(`No such ${what}`);

/** Packages a visitor may see: published, in an open service of an open category. */
export const visiblePackage = {
  status: 'PUBLISHED',
  category: { isOpen: true, parent: { isOpen: true } },
} as const satisfies Prisma.PackageWhereInput;

export const packageInclude = {
  category: { include: { parent: true } },
} as const satisfies Prisma.PackageInclude;

type PackageRow = Prisma.PackageGetPayload<{ include: typeof packageInclude }>;

const droneLicensed = (attributes: Prisma.JsonValue) =>
  typeof attributes === 'object' &&
  attributes !== null &&
  !Array.isArray(attributes) &&
  attributes.droneLicensed === true;

const languages = (value: string[]) => Language.array().catch([]).parse(value);

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

/**
 * How high a vendor ranks by default. Range of packages, bookings completed through
 * the platform, and how they were rated each count, and each is capped so one
 * strong signal cannot bury the others. A rating below three stars counts against.
 */
export function relevance(packages: number, trust: VendorTrust): number {
  const { average, count } = trust.rating;
  return (
    Math.min(packages, 5) +
    Math.min(trust.completedBookings, 10) +
    (average === null ? 0 : (average - 3) * Math.min(count, 10))
  );
}

/**
 * What signed-out visitors read. These are read-only joins across the vendor,
 * package and availability tables; nothing here writes.
 */
@Injectable()
export class MarketplaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly reviews: ReviewsService,
  ) {}

  async listCategory(categorySlug: string, query: ParsedListingQuery): Promise<ListingPage> {
    const category = await this.prisma.category.findFirst({
      where: { slug: categorySlug, parentId: null, isOpen: true, vendorType: { isOpen: true } },
      include: { children: { where: { isOpen: true } } },
    });
    if (!category) throw notFound('category');

    let services = category.children;
    if (query.service) {
      services = services.filter((service) => service.slug === query.service);
      if (services.length === 0) throw new BadRequestException('No such service in this category');
    }
    const serviceIds = services.map((service) => service.id);

    const district = query.district
      ? await this.prisma.district.findUnique({ where: { code: query.district } })
      : null;
    if (query.district && !district) throw notFound('district');

    const packageWhere = { ...visiblePackage, categoryId: { in: serviceIds } };
    const vendors = await this.prisma.vendor.findMany({
      where: {
        status: 'APPROVED',
        vendorTypeId: category.vendorTypeId,
        packages: { some: packageWhere },
        ...(district && {
          OR: [
            { baseDistrictId: district.id },
            { districts: { some: { districtId: district.id } } },
          ],
        }),
        ...(query.date && { availability: { none: { date: toDate(query.date) } } }),
        ...(query.language && { languages: { has: query.language } }),
        ...(query.femaleLed && { femaleLed: true }),
        ...(query.drone && { attributes: { path: ['droneLicensed'], equals: true } }),
      },
      include: {
        baseDistrict: true,
        packages: { where: packageWhere, include: packageInclude },
        portfolioItems: {
          include: { file: true },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        },
      },
    });

    const trust = await this.reviews.trust(vendors.map((vendor) => vendor.id));
    const ranked = vendors
      .map((vendor) => {
        const vendorTrust = trust.get(vendor.id)!;
        const prices = vendor.packages.map((item) => item.priceCents);
        const cover =
          vendor.portfolioItems.find((item) => item.categoryId === category.id) ??
          vendor.portfolioItems[0];
        const card: ListingCard = {
          slug: vendor.slug,
          displayName: vendor.displayName,
          baseDistrict: vendor.baseDistrict.name,
          languages: languages(vendor.languages),
          teamSize: vendor.teamSize,
          femaleLed: vendor.femaleLed,
          droneLicensed: droneLicensed(vendor.attributes),
          cover: cover ? this.photo(cover) : null,
          services: [...new Set(vendor.packages.map((item) => item.category.name))].sort(),
          // A vendor in this list has at least one package, so the spread exists.
          packages: spreadPackages(vendor.packages)!,
          rating: vendorTrust.rating,
          completedBookings: vendorTrust.completedBookings,
        };
        return {
          card,
          low: Math.min(...prices),
          high: Math.max(...prices),
          relevance: relevance(vendor.packages.length, vendorTrust),
          updated: Math.max(...vendor.packages.map((item) => item.updatedAt.getTime())),
        };
      })
      .sort((a, b) => {
        if (query.sort === 'price-low') return a.low - b.low || b.relevance - a.relevance;
        if (query.sort === 'price-high') return b.high - a.high || b.relevance - a.relevance;
        return b.relevance - a.relevance || b.updated - a.updated;
      });

    const pageCount = Math.max(1, Math.ceil(ranked.length / LISTING_PAGE_SIZE));
    const start = (query.page - 1) * LISTING_PAGE_SIZE;
    return {
      category: { slug: category.slug, name: category.name },
      district: district ? { code: district.code, name: district.name } : null,
      items: ranked.slice(start, start + LISTING_PAGE_SIZE).map(({ card }) => card),
      total: ranked.length,
      page: query.page,
      pageCount,
    };
  }

  /** Every approved profile, for the sitemap. A profile changes when its packages do. */
  async sitemap(): Promise<SitemapVendors> {
    const rows = await this.prisma.vendor.findMany({
      where: { status: 'APPROVED' },
      select: {
        slug: true,
        updatedAt: true,
        packages: {
          where: visiblePackage,
          select: { updatedAt: true },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { slug: 'asc' },
    });
    return {
      items: rows.map((row) => {
        const latest = row.packages[0]?.updatedAt;
        const updatedAt = latest && latest > row.updatedAt ? latest : row.updatedAt;
        return { slug: row.slug, updatedAt: updatedAt.toISOString() };
      }),
    };
  }

  async getVendor(slug: string): Promise<PublicVendor> {
    const vendor = await this.prisma.vendor.findFirst({
      where: { slug, status: 'APPROVED' },
      include: {
        vendorType: true,
        baseDistrict: true,
        districts: { include: { district: true } },
        portfolioItems: {
          include: { file: true, category: true },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        },
        packages: {
          where: visiblePackage,
          include: packageInclude,
          orderBy: [{ priceCents: 'asc' }, { title: 'asc' }],
        },
      },
    });
    if (!vendor) throw notFound('photographer');
    const [reviews, trust] = await Promise.all([
      this.reviews.forVendor(vendor.id),
      this.reviews.trust([vendor.id]),
    ]);

    return {
      slug: vendor.slug,
      displayName: vendor.displayName,
      bio: vendor.bio ?? '',
      vendorType: { code: vendor.vendorType.code, labelSingular: vendor.vendorType.labelSingular },
      baseDistrict: { code: vendor.baseDistrict.code, name: vendor.baseDistrict.name },
      serviceDistricts: vendor.districts
        .map(({ district }) => ({ code: district.code, name: district.name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      travelRadiusKm: vendor.travelRadiusKm,
      languages: languages(vendor.languages),
      teamSize: vendor.teamSize,
      femaleLed: vendor.femaleLed,
      droneLicensed: droneLicensed(vendor.attributes),
      memberSince: vendor.createdAt.toISOString(),
      portfolio: vendor.portfolioItems.map((item) => ({
        ...this.photo(item),
        category: item.category.name,
      })),
      packages: vendor.packages.map(toPublicPackage),
      reviews,
      completedBookings: trust.get(vendor.id)!.completedBookings,
    };
  }

  async getPackage(slug: string, id: string): Promise<PublicPackageDetail> {
    const row = await this.prisma.package.findFirst({
      where: { ...visiblePackage, id, vendor: { slug, status: 'APPROVED' } },
      include: { ...packageInclude, vendor: { include: { baseDistrict: true } } },
    });
    if (!row) throw notFound('package');
    return {
      vendor: {
        slug: row.vendor.slug,
        displayName: row.vendor.displayName,
        baseDistrict: row.vendor.baseDistrict.name,
      },
      package: toPublicPackage(row),
    };
  }

  async checkDate(slug: string, date: string): Promise<DateCheck> {
    const vendor = await this.prisma.vendor.findFirst({
      where: { slug, status: 'APPROVED' },
      select: { id: true },
    });
    if (!vendor) throw notFound('photographer');
    const block = await this.prisma.availabilityBlock.findUnique({
      where: { vendorId_date: { vendorId: vendor.id, date: toDate(date) } },
      select: { id: true },
    });
    return { date, available: !block };
  }

  private photo(item: Prisma.PortfolioItemGetPayload<{ include: { file: true } }>): Photo {
    return { url: this.storage.publicUrl(item.file), altText: item.altText };
  }
}

export function toPublicPackage(row: PackageRow): PublicPackage {
  const parent = row.category.parent ?? row.category;
  return {
    id: row.id,
    service: { slug: row.category.slug, name: row.category.name },
    category: { slug: parent.slug, name: parent.name },
    title: row.title,
    description: row.description,
    priceCents: row.priceCents,
    depositCents: row.depositCents,
    attributes: row.attributes as PublicPackage['attributes'],
  };
}
