import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class BillingService {
  /** Puts an approved vendor on the Free plan, unless a plan is already active. */
  async ensureFreePlan(vendorId: string, tx: Prisma.TransactionClient): Promise<void> {
    const active = await tx.subscription.findFirst({ where: { vendorId, status: 'ACTIVE' } });
    if (active) return;
    const plan = await tx.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    await tx.subscription.create({ data: { vendorId, planId: plan.id } });
  }
}
