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
  // Off until the launch condition is met: clients can browse but not request.
  await prisma.featureFlag.upsert({
    where: { key: 'CLIENT_BOOKINGS_OPEN' },
    update: {},
    create: {
      key: 'CLIENT_BOOKINGS_OPEN',
      description: 'Lets clients send booking requests. Off while photographers are onboarded',
    },
  });
}

/** One account per role, for local work and staging. */
export async function seedDemoAccounts(prisma: PrismaClient, password: string): Promise<void> {
  // Local work and staging need the whole flow, so bookings are open here.
  await prisma.featureFlag.update({
    where: { key: 'CLIENT_BOOKINGS_OPEN' },
    data: { enabled: true },
  });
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

const demoAttributes = (
  hours: number,
  editedImages: number,
  extras: Record<string, boolean> = {},
) => ({
  hours,
  shooters: hours > 4 ? 2 : 1,
  editedImages,
  rawDelivery: true,
  albumIncluded: false,
  droneIncluded: false,
  videoIncluded: false,
  travelRadiusKm: 25,
  turnaroundDays: 7,
  ...extras,
});

const demoSellers = [
  {
    slug: 'lagoon-light',
    displayName: 'Lagoon Light',
    base: 'gampaha',
    serves: ['colombo'],
    languages: ['si', 'en'],
    femaleLed: true,
    packages: [
      ['birthday', 'Birthday party, 3 hours', 2_800_000, demoAttributes(3, 150)],
      ['baby-and-newborn', 'Newborn at home, 2 hours', 3_500_000, demoAttributes(2, 40)],
      [
        'graduation',
        'Graduation day, 4 hours',
        4_500_000,
        demoAttributes(4, 200, { albumIncluded: true }),
      ],
    ],
  },
  {
    slug: 'kelani-frames',
    displayName: 'Kelani Frames',
    base: 'colombo',
    serves: ['gampaha', 'kalutara'],
    languages: ['si', 'ta', 'en'],
    femaleLed: false,
    drone: true,
    packages: [
      ['corporate-headshot', 'Team headshots, up to 15 people', 6_000_000, demoAttributes(3, 45)],
      [
        'conference',
        'Conference coverage, full day',
        12_000_000,
        demoAttributes(8, 400, { droneIncluded: true }),
      ],
    ],
  },
] as const;

/** A few approved photographers with packages, so the marketplace has something to show. */
export async function seedDemoMarketplace(prisma: PrismaClient, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  const vendorType = await prisma.vendorType.findUniqueOrThrow({
    where: { code: PHOTOGRAPHER.code },
  });
  const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
  for (const seller of demoSellers) {
    if (await prisma.vendor.findUnique({ where: { slug: seller.slug } })) continue;
    const districts = new Map(
      (
        await prisma.district.findMany({
          where: { code: { in: [seller.base, ...seller.serves] } },
        })
      ).map((row) => [row.code, row.id]),
    );
    const services = new Map(
      (
        await prisma.category.findMany({
          where: { slug: { in: seller.packages.map(([service]) => service) } },
        })
      ).map((row) => [row.slug, row.id]),
    );
    const user = await prisma.user.upsert({
      where: { email: `${seller.slug}@example.test` },
      update: {},
      create: {
        email: `${seller.slug}@example.test`,
        name: seller.displayName,
        role: 'VENDOR',
        passwordHash,
      },
    });
    await prisma.vendor.create({
      data: {
        userId: user.id,
        vendorTypeId: vendorType.id,
        slug: seller.slug,
        displayName: seller.displayName,
        bio: `${seller.displayName} photographs families, events and teams across the Western province.`,
        status: 'APPROVED',
        baseDistrictId: districts.get(seller.base)!,
        languages: [...seller.languages],
        femaleLed: seller.femaleLed,
        attributes: { droneLicensed: 'drone' in seller },
        travelRadiusKm: 30,
        districts: { create: seller.serves.map((code) => ({ districtId: districts.get(code)! })) },
        subscriptions: { create: { planId: plan.id } },
        packages: {
          create: seller.packages.map(([service, title, priceCents, attributes]) => ({
            categoryId: services.get(service)!,
            title,
            priceCents,
            depositCents: Math.round(priceCents / 4),
            attributes,
            status: 'PUBLISHED' as const,
          })),
        },
      },
    });
  }
}
