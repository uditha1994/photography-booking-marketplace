import { addDays, todayInSriLanka } from '@pbm/shared';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_ORIGIN, PASSWORD, startTestApp } from './helpers.js';

const { app, prisma, http, adminCookie } = await startTestApp();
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

const birthday = {
  service: 'birthday',
  title: 'Birthday party, 3 hours',
  description: 'Candids, the cake and a family group photo.',
  priceCents: 2_800_000,
  depositCents: 700_000,
  attributes,
};

let counter = 0;

/** A vendor with a saved profile, approved unless asked otherwise. */
async function newVendor({ approved = true } = {}) {
  counter += 1;
  const email = `seller${counter}@example.test`;
  const { body } = await http()
    .post('/v1/auth/register/vendor')
    .send({ name: 'Seller', email, phone: '0771234567', password: PASSWORD })
    .expect(201);
  const auth = { Authorization: `Bearer ${body.accessToken}` };
  await http()
    .put('/v1/vendor/application/profile')
    .set(auth)
    .send({
      vendorType: 'PHOTOGRAPHER',
      displayName: `Seller ${counter}`,
      bio: 'Family photography across the Western province.',
      baseDistrict: 'colombo',
      serviceDistricts: [],
      travelRadiusKm: 30,
      languages: ['en'],
      teamSize: 1,
      femaleLed: false,
      attributes: { droneLicensed: false },
    })
    .expect(200);
  if (approved) {
    await prisma.vendor.update({ where: { userId: body.user.id }, data: { status: 'APPROVED' } });
  }
  return {
    userId: body.user.id as string,
    create: (input: object = birthday) => http().post('/v1/vendor/packages').set(auth).send(input),
    update: (id: string, input: object) =>
      http().put(`/v1/vendor/packages/${id}`).set(auth).send(input),
    publish: (id: string) => http().post(`/v1/vendor/packages/${id}/publish`).set(auth),
    archive: (id: string) => http().post(`/v1/vendor/packages/${id}/archive`).set(auth),
    list: () => http().get('/v1/vendor/packages').set(auth),
    options: () => http().get('/v1/vendor/package-options').set(auth),
    days: (query = '') => http().get(`/v1/vendor/availability${query}`).set(auth),
    block: (date: string, note?: string) =>
      http()
        .put(`/v1/vendor/availability/${date}`)
        .set(auth)
        .send(note ? { note } : {}),
    unblock: (date: string) => http().delete(`/v1/vendor/availability/${date}`).set(auth),
  };
}

let cookie: string;
beforeEach(async () => {
  cookie = await adminCookie();
});

async function categoryId(slug: string) {
  return (await prisma.category.findFirstOrThrow({ where: { slug } })).id;
}

async function setCategory(slug: string, body: object, status = 200) {
  return http()
    .patch(`/v1/admin/categories/${await categoryId(slug)}`)
    .set('Cookie', cookie)
    .set('Origin', ADMIN_ORIGIN)
    .send(body)
    .expect(status);
}

describe('packages', () => {
  it('an approved vendor publishes a complete package', async () => {
    const vendor = await newVendor();
    const { body: draft } = await vendor.create().expect(201);
    expect(draft).toMatchObject({
      status: 'DRAFT',
      service: { slug: 'birthday', name: 'Birthday' },
      category: { slug: 'family' },
      priceCents: 2_800_000,
      attributes,
    });

    const { body: published } = await vendor.publish(draft.id).expect(200);
    expect(published.status).toBe('PUBLISHED');
    const { body: list } = await vendor.list().expect(200);
    expect(list.items.map((item: { id: string }) => item.id)).toEqual([draft.id]);
  });

  it('is closed to a vendor who is not approved', async () => {
    const vendor = await newVendor({ approved: false });
    const { body } = await vendor.create().expect(403);
    expect(body.error.code).toBe('VENDOR_NOT_APPROVED');
  });

  it('offers only open services of categories that take packages', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.options().expect(200);
    const slugs = body.categories.map((category: { slug: string }) => category.slug);
    expect(slugs).toEqual(['family', 'portrait', 'corporate']);
    expect(body.categories[0].services[0]).toMatchObject({
      slug: 'birthday',
      requiredAttributes: Object.keys(attributes),
    });
  });

  it('refuses a package with a missing or unknown detail', async () => {
    const vendor = await newVendor();
    const withoutHours = { ...attributes, hours: undefined };
    const missing = await vendor.create({ ...birthday, attributes: withoutHours }).expect(400);
    expect(missing.body.error.details.fieldErrors.hours).toEqual([
      'Hours of coverage: fill this in',
    ]);

    const unknown = await vendor
      .create({ ...birthday, attributes: { ...attributes, makeup: true } })
      .expect(400);
    expect(unknown.body.error.details.formErrors).toEqual(['Not a detail of this package: makeup']);
  });

  it('refuses a deposit above the price', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.create({ ...birthday, depositCents: 3_000_000 }).expect(400);
    expect(body.error.details.fieldErrors).toHaveProperty('depositCents');
  });

  it('refuses a service that is closed or takes quotes only', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.create({ ...birthday, service: 'full-wedding' }).expect(400);
    expect(body.error.code).toBe('CATEGORY_CLOSED');
  });

  it('cannot be changed by another vendor', async () => {
    const owner = await newVendor();
    const other = await newVendor();
    const { body } = await owner.create().expect(201);
    await other.update(body.id, { ...birthday, title: 'Taken over' }).expect(404);
    await other.publish(body.id).expect(404);
  });

  it('can be archived and published again', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.create().expect(201);
    await vendor.publish(body.id).expect(200);
    expect((await vendor.archive(body.id).expect(200)).body.status).toBe('ARCHIVED');
    expect((await vendor.publish(body.id).expect(200)).body.status).toBe('PUBLISHED');
  });
});

describe('minimum prices', () => {
  it('blocks a package below the category minimum, on saving and on publishing', async () => {
    const vendor = await newVendor();
    const { body: draft } = await vendor.create({ ...birthday, priceCents: 1_500_000 }).expect(201);

    await setCategory('family', { minPriceCents: 2_000_000 });
    try {
      const saved = await vendor.create({ ...birthday, priceCents: 1_500_000 }).expect(400);
      expect(saved.body.error).toMatchObject({
        code: 'BELOW_MINIMUM_PRICE',
        message: 'The lowest price for Birthday is Rs 20,000',
        details: { minPriceCents: 2_000_000 },
      });
      const published = await vendor.publish(draft.id).expect(400);
      expect(published.body.error.code).toBe('BELOW_MINIMUM_PRICE');

      await vendor.create().expect(201);
    } finally {
      await setCategory('family', { minPriceCents: null });
    }
  });

  it('uses a service minimum before its category minimum', async () => {
    const vendor = await newVendor();
    await setCategory('family', { minPriceCents: 1_000_000 });
    await setCategory('birthday', { minPriceCents: 3_000_000 });
    try {
      const { body } = await vendor.create().expect(400);
      expect(body.error.details.minPriceCents).toBe(3_000_000);
      await vendor.create({ ...birthday, service: 'graduation' }).expect(201);
    } finally {
      await setCategory('family', { minPriceCents: null });
      await setCategory('birthday', { minPriceCents: null });
    }
  });
});

describe('admin categories', () => {
  it('lists every category with its services, open or not', async () => {
    const { body } = await http().get('/v1/admin/categories').set('Cookie', cookie).expect(200);
    const wedding = body.items.find((item: { slug: string }) => item.slug === 'wedding');
    expect(wedding).toMatchObject({ isOpen: false, bookingMode: 'QUOTE', minPriceCents: null });
    expect(wedding.services.length).toBeGreaterThan(0);
  });

  it('closes a category for clients and vendors, and records who did it', async () => {
    await setCategory('portrait', { isOpen: false });
    try {
      const { body } = await http().get('/v1/vendor-types/PHOTOGRAPHER/categories').expect(200);
      expect(body.items.map((item: { slug: string }) => item.slug)).not.toContain('portrait');

      const vendor = await newVendor();
      const closed = await vendor.create({ ...birthday, service: 'linkedin-portrait' }).expect(400);
      expect(closed.body.error.code).toBe('CATEGORY_CLOSED');

      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { action: 'category.update', entityId: await categoryId('portrait') },
        orderBy: { createdAt: 'desc' },
      });
      expect(entry.details).toMatchObject({ before: { isOpen: true }, after: { isOpen: false } });
    } finally {
      await setCategory('portrait', { isOpen: true });
    }
  });

  it('refuses an empty change and a signed-out caller', async () => {
    await setCategory('family', {}, 400);
    await http().get('/v1/admin/categories').expect(401);
  });
});

describe('availability', () => {
  const today = todayInSriLanka();
  const day = addDays(today, 10);

  it('an approved vendor blocks a date and frees it again', async () => {
    const vendor = await newVendor();
    const { body: blocked } = await vendor.block(day, 'Family wedding').expect(200);
    expect(blocked).toEqual({ date: day, reason: 'BLOCKED', note: 'Family wedding' });
    await vendor.block(day).expect(200);

    const { body: list } = await vendor.days().expect(200);
    expect(list.from).toBe(today);
    expect(list.items).toEqual([{ date: day, reason: 'BLOCKED', note: null }]);

    await vendor.unblock(day).expect(204);
    expect((await vendor.days().expect(200)).body.items).toEqual([]);
  });

  it('refuses a day in the past or too far ahead', async () => {
    const vendor = await newVendor();
    const past = await vendor.block(addDays(today, -1)).expect(400);
    expect(past.body.error.code).toBe('DATE_OUT_OF_RANGE');
    await vendor.block(addDays(today, 800)).expect(400);
    await vendor.block('2026-02-30').expect(400);
  });

  it('keeps a booked day booked', async () => {
    const vendor = await newVendor();
    const { body: pkg } = await vendor.create().expect(201);
    const row = await prisma.vendor.findUniqueOrThrow({ where: { userId: vendor.userId } });
    const client = await prisma.user.findUniqueOrThrow({ where: { email: 'client@example.test' } });
    const district = await prisma.district.findUniqueOrThrow({ where: { code: 'colombo' } });
    const booking = await prisma.booking.create({
      data: {
        reference: `TEST-${counter}`,
        clientId: client.id,
        vendorId: row.id,
        packageId: pkg.id,
        packageSnapshot: pkg,
        status: 'CONFIRMED',
        eventDate: new Date(`${day}T00:00:00Z`),
        districtId: district.id,
        venue: 'Colombo',
        totalCents: pkg.priceCents,
        depositCents: pkg.depositCents,
        expiresAt: new Date(),
      },
    });
    await prisma.availabilityBlock.create({
      data: { vendorId: row.id, date: new Date(`${day}T00:00:00Z`), bookingId: booking.id },
    });

    const { body } = await vendor.unblock(day).expect(409);
    expect(body.error.code).toBe('DATE_BOOKED');
    expect((await vendor.block(day, 'Override').expect(200)).body.reason).toBe('BOOKED');
    expect((await vendor.days().expect(200)).body.items).toEqual([
      { date: day, reason: 'BOOKED', note: null },
    ]);
  });

  it('refuses a range that is too long', async () => {
    const vendor = await newVendor();
    await vendor.days(`?from=${today}&to=${addDays(today, 500)}`).expect(400);
  });
});
