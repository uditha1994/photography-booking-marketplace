import type { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/identity/password.js';
import {
  categories,
  districtsByProvince,
  PHOTOGRAPHER,
  requiredAttributes,
} from './catalog-data.js';

/**
 * Safe to run again. Values an admin controls, such as whether a category is
 * open, are set when the row is created and left alone afterwards.
 */
export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  const vendorType = await prisma.vendorType.upsert({
    where: { code: PHOTOGRAPHER.code },
    update: {},
    create: PHOTOGRAPHER,
  });

  for (const [index, category] of categories.entries()) {
    const shared = {
      vendorTypeId: vendorType.id,
      bookingMode: category.mode,
      isOpen: category.isOpen,
      requiredAttributes,
    };
    const parent = await prisma.category.upsert({
      where: { vendorTypeId_slug: { vendorTypeId: vendorType.id, slug: category.slug } },
      update: { name: category.name, sortOrder: index },
      create: { ...shared, slug: category.slug, name: category.name, sortOrder: index },
    });
    for (const [serviceIndex, [slug, name]] of category.services.entries()) {
      await prisma.category.upsert({
        where: { vendorTypeId_slug: { vendorTypeId: vendorType.id, slug } },
        update: { name, sortOrder: serviceIndex, parentId: parent.id },
        create: { ...shared, slug, name, sortOrder: serviceIndex, parentId: parent.id },
      });
    }
  }

  for (const [province, names] of Object.entries(districtsByProvince)) {
    for (const name of names) {
      const code = name.toLowerCase().replaceAll(' ', '-');
      await prisma.district.upsert({
        where: { code },
        update: { name, province },
        create: { code, name, province },
      });
    }
  }

  const plan = await prisma.plan.upsert({
    where: { code: 'FREE' },
    update: {},
    create: { code: 'FREE', name: 'Free' },
  });
  const effectiveFrom = new Date('2026-01-01T00:00:00Z');
  await prisma.commissionRule.upsert({
    where: { planId_effectiveFrom: { planId: plan.id, effectiveFrom } },
    update: {},
    create: { planId: plan.id, rateBps: 0, effectiveFrom },
  });

  await prisma.featureFlag.upsert({
    where: { key: 'BILLING_ENABLED' },
    update: {},
    create: {
      key: 'BILLING_ENABLED',
      description: 'Shows plans and billing, and charges commission at payout',
    },
  });
}

/** One account per role, for local work and staging. */
export async function seedDemoAccounts(prisma: PrismaClient, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  const accounts = [
    { email: 'admin@example.test', name: 'Demo Admin', role: 'ADMIN' },
    { email: 'client@example.test', name: 'Demo Client', role: 'CLIENT' },
    { email: 'vendor@example.test', name: 'Demo Vendor', role: 'VENDOR' },
  ] as const;
  for (const account of accounts) {
    await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: { ...account, passwordHash },
    });
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { email: 'vendor@example.test' },
    include: { vendor: true },
  });
  if (user.vendor) return;

  const vendorType = await prisma.vendorType.findUniqueOrThrow({
    where: { code: PHOTOGRAPHER.code },
  });
  const district = await prisma.district.findUniqueOrThrow({ where: { code: 'colombo' } });
  const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
  await prisma.vendor.create({
    data: {
      userId: user.id,
      vendorTypeId: vendorType.id,
      slug: 'demo-studio',
      displayName: 'Demo Studio',
      status: 'APPROVED',
      baseDistrictId: district.id,
      languages: ['si', 'en'],
      districts: { create: { districtId: district.id } },
      subscriptions: { create: { planId: plan.id } },
    },
  });
}
