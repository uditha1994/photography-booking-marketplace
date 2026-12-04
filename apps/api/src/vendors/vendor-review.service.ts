import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AdminVendorList,
  ApplicationDecision,
  ApplicationDetail,
  ApplicationList,
  ApplicationListQuery,
  VendorStatus,
  VendorStatusChange,
} from '@pbm/shared';
import { AuditService } from '../audit/audit.service.js';
import { BillingService } from '../billing/billing.service.js';
import type { StoredFile } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { visiblePackage } from './marketplace.service.js';
import { toPortfolio, toProfile, vendorDetailInclude } from './vendor-mapper.js';

/** What an admin does with an application. */
@Injectable()
export class VendorReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly billing: BillingService,
    private readonly audit: AuditService,
  ) {}

  /** Applications waiting for a decision, the longest wait first. */
  async list({ cursor, limit }: ApplicationListQuery): Promise<ApplicationList> {
    const rows = await this.prisma.vendorVerification.findMany({
      where: { decision: 'PENDING' },
      include: { vendor: { include: { vendorType: true, baseDistrict: true } } },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor } } : {}),
    });
    return {
      items: rows.slice(0, limit).map(({ vendor, submittedAt }) => ({
        vendorId: vendor.id,
        displayName: vendor.displayName,
        vendorType: vendor.vendorType.labelSingular,
        district: vendor.baseDistrict.name,
        submittedAt: submittedAt.toISOString(),
      })),
      nextCursor: rows[limit]?.id ?? null,
    };
  }

  async get(vendorId: string): Promise<ApplicationDetail> {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { ...vendorDetailInclude, user: true },
    });
    if (!vendor) throw new NotFoundException('No such application');
    return {
      vendorId: vendor.id,
      status: vendor.status,
      slug: vendor.slug,
      statusReason: vendor.statusReason,
      owner: { name: vendor.user.name, email: vendor.user.email, phone: vendor.user.phone },
      profile: toProfile(vendor),
      portfolio: toPortfolio(vendor, this.storage),
      verifications: vendor.verifications.map((item) => ({
        idFileId: item.idFileId,
        selfieFileId: item.selfieFileId,
        decision: item.decision,
        reason: item.reason,
        submittedAt: item.submittedAt.toISOString(),
      })),
    };
  }

  async decide(
    adminId: string,
    vendorId: string,
    input: ApplicationDecision,
  ): Promise<ApplicationDetail> {
    const reason = input.decision === 'REJECTED' ? input.reason : null;
    await this.prisma.$transaction(async (tx) => {
      // Naming the status it leaves means two admins cannot both decide.
      const { count } = await tx.vendor.updateMany({
        where: { id: vendorId, status: 'PENDING_REVIEW' },
        data: { status: input.decision },
      });
      if (count === 0) {
        throw new ConflictException({
          code: 'NOT_PENDING',
          message: 'This application is not waiting for a decision',
        });
      }
      await tx.vendorVerification.updateMany({
        where: { vendorId, decision: 'PENDING' },
        data: {
          decision: input.decision,
          reason,
          reviewedById: adminId,
          reviewedAt: new Date(),
        },
      });
      if (input.decision === 'APPROVED') await this.billing.ensureFreePlan(vendorId, tx);
      await this.audit.record(
        {
          actorId: adminId,
          action: `vendor.${input.decision.toLowerCase()}`,
          entityType: 'Vendor',
          entityId: vendorId,
          ...(reason ? { details: { reason } } : {}),
        },
        tx,
      );
    });
    return this.get(vendorId);
  }

  /** Vendors in one status, by name, for suspending or reinstating. */
  async listVendors(status: VendorStatus): Promise<AdminVendorList> {
    const rows = await this.prisma.vendor.findMany({
      where: { status },
      include: {
        baseDistrict: true,
        _count: { select: { packages: { where: visiblePackage } } },
      },
      orderBy: { displayName: 'asc' },
      take: 200,
    });
    return {
      items: rows.map((row) => ({
        vendorId: row.id,
        slug: row.slug,
        displayName: row.displayName,
        status: row.status,
        district: row.baseDistrict.name,
        statusReason: row.statusReason,
        publishedPackages: row._count.packages,
      })),
    };
  }

  /**
   * Takes an approved vendor off the marketplace, or puts a suspended one back. The
   * vendor sees the reason; the audit log keeps who decided.
   */
  async changeStatus(
    adminId: string,
    vendorId: string,
    input: VendorStatusChange,
  ): Promise<ApplicationDetail> {
    const suspend = input.action === 'SUSPEND';
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.vendor.updateMany({
        where: { id: vendorId, status: suspend ? 'APPROVED' : 'SUSPENDED' },
        data: suspend
          ? { status: 'SUSPENDED', statusReason: input.reason }
          : { status: 'APPROVED', statusReason: null },
      });
      if (count === 0) {
        throw new ConflictException({
          code: 'INVALID_STATUS',
          message: suspend
            ? 'Only an approved vendor can be suspended'
            : 'Only a suspended vendor can be reinstated',
        });
      }
      await this.audit.record(
        {
          actorId: adminId,
          action: suspend ? 'vendor.suspended' : 'vendor.reinstated',
          entityType: 'Vendor',
          entityId: vendorId,
          ...(suspend ? { details: { reason: input.reason } } : {}),
        },
        tx,
      );
    });
    return this.get(vendorId);
  }

  /** A document that belongs to a submitted application. Each read is recorded. */
  async openDocument(adminId: string, fileId: string): Promise<StoredFile> {
    const file = await this.prisma.storedFile.findFirst({
      where: {
        id: fileId,
        kind: { in: ['ID_DOCUMENT', 'SELFIE'] },
        OR: [{ idVerifications: { some: {} } }, { selfieVerifications: { some: {} } }],
      },
    });
    if (!file) throw new NotFoundException('No such document');
    await this.audit.record({
      actorId: adminId,
      action: 'document.read',
      entityType: 'StoredFile',
      entityId: file.id,
    });
    return file;
  }
}
