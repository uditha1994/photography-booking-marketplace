import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  attributeFields,
  buildAttributesSchema,
  formatRupees,
  isAttributeSetKey,
  type PackageInput,
  type PackageOptions,
  type VendorPackage,
  type VendorPackageList,
} from '@pbm/shared';
import { z } from 'zod';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { requireApprovedVendor } from '../vendors/approved-vendor.js';

const packageInclude = {
  category: { include: { parent: true } },
} as const satisfies Prisma.PackageInclude;

type PackageRow = Prisma.PackageGetPayload<{ include: typeof packageInclude }>;
type ServiceRow = Prisma.CategoryGetPayload<{ include: { parent: true } }>;
type Vendor = Awaited<ReturnType<typeof requireApprovedVendor>>;

const invalid = (message: string, code = 'VALIDATION_FAILED', details?: unknown) =>
  new BadRequestException({ code, message, ...(details ? { details } : {}) });

@Injectable()
export class PackagesService {
  constructor(private readonly prisma: PrismaService) {}

  async options(userId: string): Promise<PackageOptions> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const categories = await this.prisma.category.findMany({
      where: {
        vendorTypeId: vendor.vendorTypeId,
        parentId: null,
        isOpen: true,
        bookingMode: { not: 'QUOTE' },
      },
      orderBy: { sortOrder: 'asc' },
      include: { children: { where: { isOpen: true }, orderBy: { sortOrder: 'asc' } } },
    });
    return {
      attributeSet: vendor.vendorType.attributeSet,
      categories: categories.map((category) => ({
        slug: category.slug,
        name: category.name,
        services: category.children.map((service) => ({
          slug: service.slug,
          name: service.name,
          minPriceCents: service.minPriceCents ?? category.minPriceCents,
          requiredAttributes: service.requiredAttributes,
        })),
      })),
    };
  }

  async list(userId: string): Promise<VendorPackageList> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const rows = await this.prisma.package.findMany({
      where: { vendorId: vendor.id },
      include: packageInclude,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });
    return { items: rows.map(toVendorPackage) };
  }

  async create(userId: string, input: PackageInput): Promise<VendorPackage> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const service = await this.findService(vendor, input.service);
    const row = await this.prisma.package.create({
      data: { vendorId: vendor.id, ...this.validate(vendor, service, input) },
      include: packageInclude,
    });
    return toVendorPackage(row);
  }

  async update(userId: string, id: string, input: PackageInput): Promise<VendorPackage> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    await this.findOwn(vendor.id, id);
    const service = await this.findService(vendor, input.service);
    const row = await this.prisma.package.update({
      where: { id },
      data: this.validate(vendor, service, input),
      include: packageInclude,
    });
    return toVendorPackage(row);
  }

  /** Checks the package against its service's current rules, then shows it to clients. */
  async publish(userId: string, id: string): Promise<VendorPackage> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    const current = await this.findOwn(vendor.id, id);
    const service = await this.findService(vendor, current.category.slug);
    this.validate(vendor, service, {
      service: service.slug,
      title: current.title,
      priceCents: current.priceCents,
      depositCents: current.depositCents,
      attributes: current.attributes as Record<string, unknown>,
    });
    const row = await this.prisma.package.update({
      where: { id },
      data: { status: 'PUBLISHED' },
      include: packageInclude,
    });
    return toVendorPackage(row);
  }

  async archive(userId: string, id: string): Promise<VendorPackage> {
    const vendor = await requireApprovedVendor(this.prisma, userId);
    await this.findOwn(vendor.id, id);
    const row = await this.prisma.package.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: packageInclude,
    });
    return toVendorPackage(row);
  }

  private async findOwn(vendorId: string, id: string): Promise<PackageRow> {
    const row = await this.prisma.package.findFirst({
      where: { id, vendorId },
      include: packageInclude,
    });
    if (!row) throw new NotFoundException('No such package');
    return row;
  }

  /** A service the vendor may sell: open, under an open category that takes packages. */
  private async findService(vendor: Vendor, slug: string): Promise<ServiceRow> {
    const service = await this.prisma.category.findFirst({
      where: { vendorTypeId: vendor.vendorTypeId, slug, parentId: { not: null } },
      include: { parent: true },
    });
    if (!service?.parent) throw invalid('Choose what this package is for');
    if (!service.isOpen || !service.parent.isOpen) {
      throw invalid(`${service.name} is not open for packages`, 'CATEGORY_CLOSED');
    }
    if (service.parent.bookingMode === 'QUOTE') {
      throw invalid(`${service.parent.name} takes quote requests, not packages`, 'QUOTES_ONLY');
    }
    return service;
  }

  /** The columns to write, once the input meets every rule of the service. */
  private validate(vendor: Vendor, service: ServiceRow, input: PackageInput) {
    const minimum = service.minPriceCents ?? service.parent?.minPriceCents ?? null;
    if (minimum !== null && input.priceCents < minimum) {
      throw invalid(
        `The lowest price for ${service.name} is ${formatRupees(minimum)}`,
        'BELOW_MINIMUM_PRICE',
        { minPriceCents: minimum },
      );
    }

    const schema = buildAttributesSchema(
      vendor.vendorType.attributeSet,
      service.requiredAttributes,
    );
    const attributes = schema.safeParse(input.attributes);
    if (!attributes.success) {
      throw invalid(
        'Some package details are missing or not valid',
        'VALIDATION_FAILED',
        describeAttributeErrors(vendor.vendorType.attributeSet, attributes.error),
      );
    }

    return {
      categoryId: service.id,
      title: input.title,
      description: input.description || null,
      priceCents: input.priceCents,
      depositCents: input.depositCents,
      attributes: attributes.data as Prisma.InputJsonObject,
    };
  }
}

/** Errors in the shape of z.flattenError, written with each attribute's label. */
function describeAttributeErrors(setKey: string, error: z.ZodError) {
  const labels: Record<string, { label: string }> = isAttributeSetKey(setKey)
    ? attributeFields[setKey]
    : {};
  const formErrors: string[] = [];
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    if (issue.code === 'unrecognized_keys') {
      formErrors.push(`Not a detail of this package: ${issue.keys.join(', ')}`);
      continue;
    }
    const key = String(issue.path[0]);
    const label = labels[key]?.label ?? key;
    const missing = issue.code === 'invalid_type' && issue.input === undefined;
    (fieldErrors[key] ??= []).push(
      missing ? `${label}: fill this in` : `${label}: ${issue.message}`,
    );
  }
  return { formErrors, fieldErrors };
}

function toVendorPackage(row: PackageRow): VendorPackage {
  const parent = row.category.parent ?? row.category;
  return {
    id: row.id,
    service: { slug: row.category.slug, name: row.category.name },
    category: { slug: parent.slug, name: parent.name },
    title: row.title,
    description: row.description,
    priceCents: row.priceCents,
    depositCents: row.depositCents,
    attributes: row.attributes as VendorPackage['attributes'],
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  };
}
