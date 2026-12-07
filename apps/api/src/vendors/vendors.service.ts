import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type ApplicationStep,
  isAttributeSetKey,
  MAX_PORTFOLIO_ITEMS,
  MIN_PORTFOLIO_ITEMS,
  type PortfolioItemInput,
  type VendorApplication,
  vendorAttributeSets,
  type VendorProfileInput,
  type VerificationFileKind,
} from '@pbm/shared';
import { z } from 'zod';
import type { Prisma, StoredFile, VendorStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { vendorSlug } from './slug.js';
import { toPortfolio, toProfile, type VendorDetail, vendorDetailInclude } from './vendor-mapper.js';

/** An application under review does not change while someone is reading it. */
const EDITABLE: VendorStatus[] = ['DRAFT', 'REJECTED', 'APPROVED'];
const SUBMITTABLE: VendorStatus[] = ['DRAFT', 'REJECTED'];

const locked = () =>
  new ConflictException({
    code: 'APPLICATION_LOCKED',
    message: 'This cannot be changed at the moment',
  });

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async getApplication(userId: string): Promise<VendorApplication> {
    const [vendor, files] = await Promise.all([
      this.findVendor(userId),
      this.verificationFiles(userId),
    ]);
    const missing: ApplicationStep[] = [];
    if (!vendor) missing.push('PROFILE');
    if ((vendor?.portfolioItems.length ?? 0) < MIN_PORTFOLIO_ITEMS) missing.push('PORTFOLIO');
    if (!files.ID_DOCUMENT) missing.push('ID_DOCUMENT');
    if (!files.SELFIE) missing.push('SELFIE');

    const latest = vendor?.verifications[0];
    return {
      status: vendor?.status ?? 'DRAFT',
      rejectionReason: vendor?.status === 'REJECTED' ? (latest?.reason ?? null) : null,
      statusReason: vendor?.status === 'SUSPENDED' ? vendor.statusReason : null,
      profile: vendor ? toProfile(vendor) : null,
      portfolio: vendor ? toPortfolio(vendor, this.storage) : [],
      missing,
    };
  }

  async saveProfile(userId: string, input: VendorProfileInput): Promise<VendorApplication> {
    const existing = await this.prisma.vendor.findUnique({
      where: { userId },
      include: { vendorType: true },
    });
    const vendorType =
      existing?.vendorType ??
      (await this.prisma.vendorType.findFirst({ where: { code: input.vendorType, isOpen: true } }));
    if (!vendorType) throw new BadRequestException('No such vendor type');

    const attributes = this.parseAttributes(vendorType.attributeSet, input.attributes);
    const districts = await this.findDistricts([input.baseDistrict, ...input.serviceDistricts]);
    const baseDistrictId = districts.get(input.baseDistrict);
    if (!baseDistrictId) throw new BadRequestException('No such district');

    const details = {
      displayName: input.displayName,
      bio: input.bio,
      baseDistrictId,
      travelRadiusKm: input.travelRadiusKm,
      languages: [...new Set(input.languages)],
      teamSize: input.teamSize,
      femaleLed: input.femaleLed,
      attributes,
    };
    const served = [...districts.values()].map((districtId) => ({ districtId }));

    if (existing) {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.vendor.updateMany({
          where: { id: existing.id, status: { in: EDITABLE } },
          data: details,
        });
        if (count === 0) throw locked();
        await tx.vendorDistrict.deleteMany({ where: { vendorId: existing.id } });
        await tx.vendorDistrict.createMany({
          data: served.map(({ districtId }) => ({ vendorId: existing.id, districtId })),
        });
      });
    } else {
      await this.prisma.vendor.create({
        data: {
          ...details,
          userId,
          vendorTypeId: vendorType.id,
          slug: vendorSlug(input.displayName),
          districts: { create: served },
        },
      });
    }
    return this.getApplication(userId);
  }

  async addPortfolioItem(
    userId: string,
    input: PortfolioItemInput,
    data: Buffer | undefined,
  ): Promise<VendorApplication> {
    const vendor = await this.requireEditableVendor(userId, EDITABLE);
    const category = await this.prisma.category.findFirst({
      where: { vendorTypeId: vendor.vendorTypeId, slug: input.category, isOpen: true },
    });
    if (!category) throw new BadRequestException('No such category');
    const count = await this.prisma.portfolioItem.count({ where: { vendorId: vendor.id } });
    if (count >= MAX_PORTFOLIO_ITEMS) {
      throw new ConflictException({
        code: 'PORTFOLIO_FULL',
        message: `A portfolio holds ${MAX_PORTFOLIO_ITEMS} photos`,
      });
    }

    const file = await this.storage.saveImage(userId, 'PORTFOLIO', data);
    await this.prisma.portfolioItem.create({
      data: {
        vendorId: vendor.id,
        categoryId: category.id,
        fileId: file.id,
        altText: input.altText,
        sortOrder: count,
      },
    });
    return this.getApplication(userId);
  }

  async removePortfolioItem(userId: string, itemId: string): Promise<VendorApplication> {
    const vendor = await this.requireEditableVendor(userId, EDITABLE);
    const item = await this.prisma.portfolioItem.findFirst({
      where: { id: itemId, vendorId: vendor.id },
      include: { file: true },
    });
    if (!item) throw new NotFoundException('No such photo');
    await this.prisma.portfolioItem.delete({ where: { id: item.id } });
    await this.storage.remove(item.file);
    return this.getApplication(userId);
  }

  async saveVerificationFile(
    userId: string,
    kind: VerificationFileKind,
    data: Buffer | undefined,
  ): Promise<VendorApplication> {
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (vendor && !SUBMITTABLE.includes(vendor.status)) throw locked();

    const file = await this.storage.saveImage(userId, kind, data);
    // Earlier uploads that no review refers to are not kept.
    const replaced = await this.prisma.storedFile.findMany({
      where: {
        ownerId: userId,
        kind,
        id: { not: file.id },
        idVerifications: { none: {} },
        selfieVerifications: { none: {} },
      },
    });
    for (const old of replaced) await this.storage.remove(old);
    return this.getApplication(userId);
  }

  async submit(userId: string): Promise<VendorApplication> {
    const { missing } = await this.getApplication(userId);
    if (missing.length > 0) {
      throw new ConflictException({
        code: 'APPLICATION_INCOMPLETE',
        message: 'Some steps are not finished',
        details: { missing },
      });
    }
    const files = await this.verificationFiles(userId);
    const { ID_DOCUMENT: idFile, SELFIE: selfieFile } = files;
    if (!idFile || !selfieFile) throw locked();

    await this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUniqueOrThrow({ where: { userId } });
      const { count } = await tx.vendor.updateMany({
        where: { id: vendor.id, status: { in: SUBMITTABLE } },
        data: { status: 'PENDING_REVIEW' },
      });
      if (count === 0) throw locked();
      await tx.vendorVerification.create({
        data: { vendorId: vendor.id, idFileId: idFile.id, selfieFileId: selfieFile.id },
      });
    });
    return this.getApplication(userId);
  }

  private findVendor(userId: string): Promise<VendorDetail | null> {
    return this.prisma.vendor.findUnique({ where: { userId }, include: vendorDetailInclude });
  }

  private async requireEditableVendor(userId: string, statuses: VendorStatus[]) {
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) {
      throw new ConflictException({
        code: 'PROFILE_REQUIRED',
        message: 'Save your profile first',
      });
    }
    if (!statuses.includes(vendor.status)) throw locked();
    return vendor;
  }

  private async verificationFiles(
    userId: string,
  ): Promise<Partial<Record<VerificationFileKind, StoredFile>>> {
    const files = await this.prisma.storedFile.findMany({
      where: { ownerId: userId, kind: { in: ['ID_DOCUMENT', 'SELFIE'] } },
      orderBy: { createdAt: 'desc' },
    });
    return {
      ID_DOCUMENT: files.find((file) => file.kind === 'ID_DOCUMENT'),
      SELFIE: files.find((file) => file.kind === 'SELFIE'),
    };
  }

  private parseAttributes(setKey: string, value: unknown): Prisma.InputJsonObject {
    if (!isAttributeSetKey(setKey)) throw new Error(`Unknown attribute set: ${setKey}`);
    const result = vendorAttributeSets[setKey].safeParse(value);
    if (result.success) return result.data;
    throw new BadRequestException({
      code: 'VALIDATION_FAILED',
      message: 'Some fields are not valid',
      details: z.flattenError(result.error),
    });
  }

  /** District ids by code. Fails when any code is unknown. */
  private async findDistricts(codes: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(codes)];
    const districts = await this.prisma.district.findMany({ where: { code: { in: unique } } });
    if (districts.length !== unique.length) throw new BadRequestException('No such district');
    return new Map(districts.map(({ code, id }) => [code, id]));
  }
}
