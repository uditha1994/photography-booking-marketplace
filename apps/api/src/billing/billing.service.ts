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

  /**
   * The commission a booking would carry under the vendor's plan, recorded on the
   * booking even while billing is off. A vendor with no plan is treated as Free.
   */
  async commissionFor(
    vendorId: string,
    totalCents: number,
    tx: Prisma.TransactionClient,
    at: Date = new Date(),
  ): Promise<{ rateBps: number; cents: number }> {
    const subscription = await tx.subscription.findFirst({
      where: { vendorId, status: 'ACTIVE' },
      orderBy: { startedAt: 'desc' },
    });
    const planId =
      subscription?.planId ?? (await tx.plan.findUniqueOrThrow({ where: { code: 'FREE' } })).id;
    const rule = await tx.commissionRule.findFirst({
      where: { planId, effectiveFrom: { lte: at } },
      orderBy: { effectiveFrom: 'desc' },
    });
    const rateBps = rule?.rateBps ?? 0;
    return { rateBps, cents: Math.round((totalCents * rateBps) / 10_000) };
  }
}
