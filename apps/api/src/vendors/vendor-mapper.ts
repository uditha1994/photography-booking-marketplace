import type { PortfolioItem, VendorProfile } from '@pbm/shared';
import { Language } from '@pbm/shared';
import type { Prisma } from '../generated/prisma/client.js';
import type { StorageService } from '../storage/storage.service.js';

export const vendorDetailInclude = {
  vendorType: true,
  baseDistrict: true,
  districts: { include: { district: true } },
  portfolioItems: {
    include: { file: true, category: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  },
  verifications: { orderBy: { submittedAt: 'desc' } },
} satisfies Prisma.VendorInclude;

export type VendorDetail = Prisma.VendorGetPayload<{ include: typeof vendorDetailInclude }>;

export function toProfile(vendor: VendorDetail): VendorProfile {
  return {
    slug: vendor.slug,
    vendorType: vendor.vendorType.code,
    displayName: vendor.displayName,
    bio: vendor.bio ?? '',
    baseDistrict: vendor.baseDistrict.code,
    serviceDistricts: vendor.districts.map(({ district }) => district.code).sort(),
    travelRadiusKm: vendor.travelRadiusKm,
    languages: Language.array().parse(vendor.languages),
    teamSize: vendor.teamSize,
    femaleLed: vendor.femaleLed,
    attributes: vendor.attributes as Record<string, unknown>,
  };
}

export function toPortfolio(vendor: VendorDetail, storage: StorageService): PortfolioItem[] {
  return vendor.portfolioItems.map(({ id, altText, file, category }) => ({
    id,
    altText,
    url: storage.publicUrl(file),
    category: { slug: category.slug, name: category.name },
  }));
}
