import { addDays, todayInSriLanka } from '@pbm/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { startTestApp } from './helpers.js';

const { app, prisma, http, login } = await startTestApp();
afterAll(() => app.close());

const attributes = {
  hours: 3,
  shooters: 1,
  editedImages: 150,
  rawDelivery: true,
  albumIncluded: false,
  droneIncluded: false,
  videoIncluded: false,
  travelRadiusKm: 25,
  turnaroundDays: 7,
};

const day = addDays(todayInSriLanka(), 20);
const ids = async (slugs: string[]) =>
  new Map(
    (await prisma.category.findMany({ where: { slug: { in: slugs } } })).map((row) => [
      row.slug,
      row.id,
    ]),
  );

interface Seller {
  slug: string;
  base: string;
  serves?: string[];
  status?: 'APPROVED' | 'PENDING_REVIEW';
  packages?: { service: string; priceCents: number; status?: 'PUBLISHED' | 'DRAFT' }[];
  blocked?: string[];
  languages?: string[];
  femaleLed?: boolean;
  drone?: boolean;
}

/** Writes a vendor straight to the database, with a phone number that must never leak. */
async function seller(input: Seller) {
  const vendorType = await prisma.vendorType.findUniqueOrThrow({ where: { code: 'PHOTOGRAPHER' } });
  const districts = await prisma.district.findMany({
    where: { code: { in: [input.base, ...(input.serves ?? [])] } },
  });
  const district = (code: string) => districts.find((row) => row.code === code)!.id;
  const services = await ids((input.packages ?? []).map((item) => item.service));
  const user = await prisma.user.create({
    data: {
      email: `${input.slug}@example.test`,
      name: input.slug,
      phone: '0771234567',
      passwordHash: 'not-used',
      role: 'VENDOR',
    },
  });
  return prisma.vendor.create({
    data: {
      userId: user.id,
      vendorTypeId: vendorType.id,
      slug: input.slug,
      displayName: input.slug.replaceAll('-', ' '),
      bio: 'Family photography.',
      status: input.status ?? 'APPROVED',
      baseDistrictId: district(input.base),
      languages: input.languages ?? ['en'],
      femaleLed: input.femaleLed ?? false,
      attributes: { droneLicensed: input.drone ?? false },
      districts: { create: (input.serves ?? []).map((code) => ({ districtId: district(code) })) },
      packages: {
        create: (input.packages ?? []).map((item, index) => ({
          categoryId: services.get(item.service)!,
          title: `${item.service} package ${index + 1}`,
          priceCents: item.priceCents,
          depositCents: 500_000,
          attributes,
          status: item.status ?? 'PUBLISHED',
        })),
      },
      availability: {
        create: (input.blocked ?? []).map((date) => ({ date: new Date(`${date}T00:00:00Z`) })),
      },
    },
  });
}

const birthday = (priceCents: number, status?: 'DRAFT') => ({
  service: 'birthday',
  priceCents,
  ...(status && { status }),
});

await seller({
  slug: 'gampaha-free',
  base: 'colombo',
  serves: ['gampaha'],
  packages: [
    birthday(2_500_000),
    birthday(6_000_000),
    { service: 'graduation', priceCents: 3_000_000 },
  ],
  femaleLed: true,
  languages: ['si', 'en'],
});
await seller({
  slug: 'gampaha-single',
  base: 'gampaha',
  packages: [birthday(4_000_000)],
  drone: true,
});
await seller({
  slug: 'gampaha-busy',
  base: 'gampaha',
  packages: [birthday(3_000_000)],
  blocked: [day],
});
await seller({ slug: 'kandy-only', base: 'kandy', packages: [birthday(3_000_000)] });
await seller({
  slug: 'not-approved',
  base: 'gampaha',
  status: 'PENDING_REVIEW',
  packages: [birthday(3_000_000)],
});
await seller({ slug: 'drafts-only', base: 'gampaha', packages: [birthday(3_000_000, 'DRAFT')] });
await seller({
  slug: 'portrait-only',
  base: 'gampaha',
  packages: [{ service: 'corporate-headshot', priceCents: 1_500_000 }],
});

const list = (category: string, query = '') =>
  http().get(`/v1/marketplace/categories/${category}/vendors${query}`);
const slugs = (body: { items: { slug: string }[] }) => body.items.map((item) => item.slug);

describe('category listing', () => {
  it('a signed-out visitor finds a photographer by category, district and date', async () => {
    const { body } = await list('family', `?district=gampaha&date=${day}`).expect(200);
    expect(body.district).toEqual({ code: 'gampaha', name: 'Gampaha' });
    expect(slugs(body)).toEqual(['gampaha-free', 'gampaha-single']);
  });

  it('shows no bare lowest price: one package is named, more are a range', async () => {
    const { body } = await list('family', '?district=gampaha').expect(200);
    const cards = new Map(body.items.map((item: { slug: string }) => [item.slug, item]));
    expect(cards.get('gampaha-free')).toMatchObject({
      packages: { kind: 'range', count: 3, lowCents: 2_500_000, highCents: 6_000_000 },
      services: ['Birthday', 'Graduation'],
    });
    expect(cards.get('gampaha-single')).toMatchObject({
      packages: { kind: 'single', title: 'birthday package 1', priceCents: 4_000_000 },
    });
    for (const card of body.items) {
      expect(['single', 'range']).toContain(card.packages.kind);
      expect(card).not.toHaveProperty('minPriceCents');
    }
  });

  it('sorts by relevance by default and by price when asked', async () => {
    const relevance = await list('family', '?district=gampaha').expect(200);
    expect(slugs(relevance.body)[0]).toBe('gampaha-free');
    const cheap = await list('family', '?district=gampaha&sort=price-low').expect(200);
    expect(slugs(cheap.body)).toEqual(['gampaha-free', 'gampaha-busy', 'gampaha-single']);
  });

  it('filters by service, language, female-led and drone licence', async () => {
    expect(slugs((await list('family', '?service=graduation').expect(200)).body)).toEqual([
      'gampaha-free',
    ]);
    expect(slugs((await list('family', '?language=si').expect(200)).body)).toEqual([
      'gampaha-free',
    ]);
    expect(slugs((await list('family', '?femaleLed=true').expect(200)).body)).toEqual([
      'gampaha-free',
    ]);
    expect(slugs((await list('family', '?drone=true').expect(200)).body)).toEqual([
      'gampaha-single',
    ]);
  });

  it('answers 404 for an unknown or closed category and an unknown district', async () => {
    await list('nothing').expect(404);
    await list('wedding').expect(404);
    await list('family', '?district=atlantis').expect(404);
    await list('family', '?service=conference').expect(400);
  });

  it('keeps each category to its own packages', async () => {
    const { body } = await list('portrait').expect(200);
    expect(slugs(body)).toEqual(['portrait-only']);
  });
});

describe('vendor profile', () => {
  it('shows published packages and no contact details', async () => {
    const response = await http().get('/v1/marketplace/vendors/gampaha-free').expect(200);
    expect(response.body.packages).toHaveLength(3);
    expect(response.body.serviceDistricts).toEqual([{ code: 'gampaha', name: 'Gampaha' }]);
    expect(response.text).not.toContain('0771234567');
    expect(response.text).not.toContain('@example.test');
  });

  it('hides drafts and vendors who are not approved', async () => {
    expect(
      (await http().get('/v1/marketplace/vendors/drafts-only').expect(200)).body.packages,
    ).toEqual([]);
    await http().get('/v1/marketplace/vendors/not-approved').expect(404);
  });

  it('shows one published package and hides a draft one', async () => {
    const vendor = await prisma.vendor.findUniqueOrThrow({
      where: { slug: 'gampaha-single' },
      include: { packages: true },
    });
    const id = vendor.packages[0]!.id;
    const { body } = await http()
      .get(`/v1/marketplace/vendors/gampaha-single/packages/${id}`)
      .expect(200);
    expect(body).toMatchObject({
      vendor: { slug: 'gampaha-single', baseDistrict: 'Gampaha' },
      package: { id, priceCents: 4_000_000, service: { slug: 'birthday' } },
    });

    const draft = await prisma.package.findFirstOrThrow({
      where: { vendor: { slug: 'drafts-only' } },
    });
    await http().get(`/v1/marketplace/vendors/drafts-only/packages/${draft.id}`).expect(404);
    await http().get(`/v1/marketplace/vendors/gampaha-free/packages/${id}`).expect(404);
  });

  it('says whether a date is free', async () => {
    const busy = await http().get(`/v1/marketplace/vendors/gampaha-busy/dates/${day}`).expect(200);
    expect(busy.body).toEqual({ date: day, available: false });
    const free = await http().get(`/v1/marketplace/vendors/gampaha-free/dates/${day}`).expect(200);
    expect(free.body.available).toBe(true);
  });
});

describe('shortlist', () => {
  it('lets a client save and remove photographers', async () => {
    const { body: session } = await login('client@example.test').expect(200);
    const auth = { Authorization: `Bearer ${session.accessToken}` };
    await http().put('/v1/shortlist/gampaha-free').set(auth).expect(204);
    await http().put('/v1/shortlist/gampaha-free').set(auth).expect(204);
    await http().put('/v1/shortlist/not-approved').set(auth).expect(404);

    const { body } = await http().get('/v1/shortlist').set(auth).expect(200);
    expect(body.items).toEqual([
      expect.objectContaining({ slug: 'gampaha-free', packageCount: 3 }),
    ]);

    await http().delete('/v1/shortlist/gampaha-free').set(auth).expect(204);
    expect((await http().get('/v1/shortlist').set(auth).expect(200)).body.items).toEqual([]);
  });

  it('is for signed-in clients only', async () => {
    await http().get('/v1/shortlist').expect(401);
    const { body } = await login('vendor@example.test').expect(200);
    await http()
      .get('/v1/shortlist')
      .set({ Authorization: `Bearer ${body.accessToken}` })
      .expect(403);
  });
});

describe('sitemap', () => {
  it('lists approved profiles only, for search engines', async () => {
    const { body } = await http().get('/v1/marketplace/sitemap').expect(200);
    const slugs = body.items.map((item: { slug: string }) => item.slug);
    expect(slugs).toContain('gampaha-free');
    expect(slugs).not.toContain('not-approved');
    expect(body.items[0]).toEqual({ slug: expect.any(String), updatedAt: expect.any(String) });
  });
});
