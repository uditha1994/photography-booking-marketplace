import { Injectable, NotFoundException } from '@nestjs/common';
import type { FeatureFlagKey, FeatureFlagList, PublicFlags } from '@pbm/shared';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Switches an admin can turn without a deploy. Read from the database on each use:
 * the table is tiny and a change takes effect at once on every API instance.
 */
@Injectable()
export class FeatureFlagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** A flag that is missing counts as off. */
  async isEnabled(key: FeatureFlagKey): Promise<boolean> {
    const flag = await this.prisma.featureFlag.findUnique({ where: { key } });
    return flag?.enabled ?? false;
  }

  async list(): Promise<FeatureFlagList> {
    const items = await this.prisma.featureFlag.findMany({
      select: { key: true, enabled: true, description: true },
      orderBy: { key: 'asc' },
    });
    return { items };
  }

  async publicFlags(): Promise<PublicFlags> {
    return { clientBookingsOpen: await this.isEnabled('CLIENT_BOOKINGS_OPEN') };
  }

  async set(actorId: string, key: string, enabled: boolean): Promise<FeatureFlagList> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.featureFlag.updateMany({ where: { key }, data: { enabled } });
      if (count === 0) throw new NotFoundException('No such flag');
      await this.audit.record(
        {
          actorId,
          action: enabled ? 'flag.enabled' : 'flag.disabled',
          entityType: 'FeatureFlag',
          entityId: key,
        },
        tx,
      );
    });
    return this.list();
  }
}
