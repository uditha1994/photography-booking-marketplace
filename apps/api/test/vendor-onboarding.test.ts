import type { VendorApplication } from '@pbm/shared';
import { MAX_UPLOAD_BYTES } from '@pbm/shared';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_ORIGIN, PASSWORD, startTestApp } from './helpers.js';
import { FAKE_PNG, PHONE_JPEG, PNG } from './images.js';

const { app, prisma, http, login, adminCookie } = await startTestApp();
afterAll(() => app.close());

const profile = {
  vendorType: 'PHOTOGRAPHER',
  displayName: 'Lagoon Studio',
  bio: 'Family and corporate photography across the Western province.',
  baseDistrict: 'colombo',
  serviceDistricts: ['gampaha'],
  travelRadiusKm: 40,
  languages: ['si', 'en'],
  teamSize: 2,
  femaleLed: true,
  attributes: { droneLicensed: false },
};

let counter = 0;

/** Registers a new vendor and returns calls made as that vendor. */
async function newVendor() {
  counter += 1;
  const email = `applicant${counter}@example.test`;
  const { body } = await http()
    .post('/v1/auth/register/vendor')
    .send({ name: 'Applicant', email, phone: '077 123 4567', password: PASSWORD })
    .expect(201);
  const auth = { Authorization: `Bearer ${body.accessToken}` };
  const base = '/v1/vendor/application';
  return {
    email,
    auth,
    get: () => http().get(base).set(auth),
    saveProfile: (changes = {}) =>
      http()
        .put(`${base}/profile`)
        .set(auth)
        .send({ ...profile, ...changes }),
    addPhoto: (data: Buffer = PNG, category = 'family') =>
      http()
        .post(`${base}/portfolio`)
        .set(auth)
        .field({ category, altText: 'A family at the beach' })
        .attach('file', data, 'photo.png'),
    removePhoto: (id: string) => http().delete(`${base}/portfolio/${id}`).set(auth),
    addDocument: (kind: string, data: Buffer = PNG) =>
      http().post(`${base}/documents`).set(auth).field({ kind }).attach('file', data, 'id.png'),
    submit: () => http().post(`${base}/submit`).set(auth),
  };
}

type Vendor = Awaited<ReturnType<typeof newVendor>>;

async function complete(vendor: Vendor) {
  await vendor.saveProfile().expect(200);
  for (let i = 0; i < 3; i += 1) await vendor.addPhoto().expect(201);
  await vendor.addDocument('ID_DOCUMENT').expect(201);
  await vendor.addDocument('SELFIE').expect(201);
}

async function submitted() {
  const vendor = await newVendor();
  await complete(vendor);
  await vendor.submit().expect(200);
  const row = await prisma.vendor.findFirstOrThrow({
    where: { user: { email: vendor.email } },
    include: { verifications: true },
  });
  return { vendor, vendorId: row.id, verification: row.verifications[0]! };
}

let cookie: string;
beforeEach(async () => {
  cookie = await adminCookie();
});

const adminGet = (path: string) => http().get(`/v1/admin${path}`).set('Cookie', cookie);
const decide = (vendorId: string, body: object) =>
  http()
    .post(`/v1/admin/vendor-applications/${vendorId}/decision`)
    .set('Cookie', cookie)
    .set('Origin', ADMIN_ORIGIN)
    .send(body);

describe('vendor sign-up', () => {
  it('creates a vendor account that can sign in', async () => {
    const vendor = await newVendor();
    const { body } = await login(vendor.email).expect(200);
    expect(body.user.role).toBe('VENDOR');
  });

  it('cannot be used to take a role', async () => {
    const { body } = await http()
      .post('/v1/auth/register/vendor')
      .send({
        name: 'Applicant',
        email: 'sneaky@example.test',
        phone: '0771234567',
        password: PASSWORD,
        role: 'ADMIN',
      })
      .expect(201);
    expect(body.user.role).toBe('VENDOR');
  });

  it('refuses an email that is taken, whatever its case', async () => {
    const { email } = await newVendor();
    const { body } = await http()
      .post('/v1/auth/register/vendor')
      .send({
        name: 'Other',
        email: email.toUpperCase(),
        phone: '0771234567',
        password: PASSWORD,
      })
      .expect(409);
    expect(body.error.code).toBe('EMAIL_TAKEN');
  });
});

describe('application', () => {
  it('starts as a draft that lists what is missing', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.get().expect(200);
    expect(body).toMatchObject({
      status: 'DRAFT',
      profile: null,
      missing: ['PROFILE', 'PORTFOLIO', 'ID_DOCUMENT', 'SELFIE'],
    });
  });

  it('saves the profile and changes it', async () => {
    const vendor = await newVendor();
    const first = await vendor.saveProfile().expect(200);
    expect(first.body.profile).toMatchObject({
      displayName: 'Lagoon Studio',
      serviceDistricts: ['colombo', 'gampaha'],
      attributes: { droneLicensed: false },
    });
    const second = await vendor
      .saveProfile({ displayName: 'Harbour Studio', serviceDistricts: [] })
      .expect(200);
    expect(second.body.profile).toMatchObject({
      displayName: 'Harbour Studio',
      serviceDistricts: ['colombo'],
      slug: first.body.profile.slug,
    });
  });

  it('gives a name in Sinhala a usable slug', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.saveProfile({ displayName: 'ඡායාරූප' }).expect(200);
    expect(body.profile.slug).toMatch(/^vendor-[0-9a-f]{8}$/);
  });

  it.each([
    ['an unknown district', { baseDistrict: 'atlantis' }],
    ['an unknown attribute', { attributes: { droneLicensed: true, price: 5 } }],
    ['no language', { languages: [] }],
  ])('refuses a profile with %s', async (_, changes) => {
    const vendor = await newVendor();
    await vendor.saveProfile(changes).expect(400);
  });

  it('needs a profile before a portfolio', async () => {
    const vendor = await newVendor();
    const { body } = await vendor.addPhoto().expect(409);
    expect(body.error.code).toBe('PROFILE_REQUIRED');
  });

  it('cannot be submitted before it is complete', async () => {
    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    const { body } = await vendor.submit().expect(409);
    expect(body.error.details.missing).toEqual(['PORTFOLIO', 'ID_DOCUMENT', 'SELFIE']);
  });

  it('is locked while under review', async () => {
    const { vendor } = await submitted();
    const { body } = (await vendor.get()) as { body: VendorApplication };
    expect(body.status).toBe('PENDING_REVIEW');
    await vendor.saveProfile().expect(409);
    await vendor.addPhoto().expect(409);
    await vendor.removePhoto(body.portfolio[0]!.id).expect(409);
    await vendor.addDocument('SELFIE').expect(409);
    await vendor.submit().expect(409);
  });

  it('does not let one vendor remove the photo of another', async () => {
    const [owner, other] = [await newVendor(), await newVendor()];
    await owner.saveProfile().expect(200);
    await other.saveProfile().expect(200);
    const { body } = await owner.addPhoto().expect(201);
    await other.removePhoto(body.portfolio[0].id).expect(404);
  });

  it('is closed to clients and to people who are signed out', async () => {
    await http().get('/v1/vendor/application').expect(401);
    const { body } = await login('client@example.test').expect(200);
    await http()
      .get('/v1/vendor/application')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(403);
  });
});

describe('files', () => {
  it('refuses content that is not an image, whatever its name says', async () => {
    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    const { body } = await vendor.addPhoto(Buffer.from('<script>alert(1)</script>')).expect(400);
    expect(body.error.code).toBe('UNSUPPORTED_FILE');
  });

  it('refuses a file above the size limit', async () => {
    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    await vendor.addPhoto(Buffer.concat([PNG, Buffer.alloc(MAX_UPLOAD_BYTES)])).expect(413);
  });

  it('refuses a category that is not open', async () => {
    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    await vendor.addPhoto(PNG, 'wedding').expect(400);
  });

  it('serves a portfolio photo to anyone and stops when it is removed', async () => {
    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    const { body } = await vendor.addPhoto().expect(201);
    const [photo] = body.portfolio;
    expect((await fetch(photo.url)).status).toBe(200);
    await vendor.removePhoto(photo.id).expect(200);
    expect((await fetch(photo.url)).status).toBe(404);
  });

  it('keeps ID documents out of reach without an admin session', async () => {
    const { vendor, verification } = await submitted();
    const path = `/v1/admin/documents/${verification.idFileId}`;

    await http().get(path).expect(401);
    await http().get(path).set(vendor.auth).expect(403);
    const client = await login('client@example.test').expect(200);
    await http().get(path).set('Authorization', `Bearer ${client.body.accessToken}`).expect(403);

    const file = await prisma.storedFile.findUniqueOrThrow({
      where: { id: verification.idFileId },
    });
    expect(file.visibility).toBe('PRIVATE');
    for (const bucket of ['pbm-test-private', 'pbm-test-public']) {
      const direct = await fetch(`http://localhost:7070/${bucket}/${file.objectKey}`);
      expect(direct.ok).toBe(false);
    }

    const opened = await adminGet(`/documents/${verification.idFileId}`).expect(200);
    expect((await sharp(opened.body as Buffer).metadata()).format).toBe('png');
    expect(opened.headers['cache-control']).toBe('private, no-store');
    expect(
      await prisma.auditLog.count({ where: { action: 'document.read', entityId: file.id } }),
    ).toBe(1);
  });

  it('does not open documents that have not been submitted', async () => {
    const vendor = await newVendor();
    await vendor.addDocument('SELFIE').expect(201);
    const file = await prisma.storedFile.findFirstOrThrow({
      where: { owner: { email: vendor.email } },
    });
    await adminGet(`/documents/${file.id}`).expect(404);
  });

  it('keeps only the latest document that was not submitted', async () => {
    const vendor = await newVendor();
    await vendor.addDocument('SELFIE').expect(201);
    await vendor.addDocument('SELFIE').expect(201);
    expect(await prisma.storedFile.count({ where: { owner: { email: vendor.email } } })).toBe(1);
  });
});

describe('review', () => {
  it('lists waiting applications, the longest wait first, page by page', async () => {
    const first = await submitted();
    const second = await submitted();
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `&cursor=${cursor}` : '';
      const { body } = await adminGet(`/vendor-applications?limit=1${query}`).expect(200);
      seen.push(...body.items.map((item: { vendorId: string }) => item.vendorId));
      cursor = body.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.indexOf(first.vendorId)).toBeGreaterThanOrEqual(0);
    expect(seen.indexOf(first.vendorId)).toBeLessThan(seen.indexOf(second.vendorId));
  });

  it('approves, puts the vendor on the Free plan and records who did it', async () => {
    const { vendor, vendorId } = await submitted();
    await decide(vendorId, { decision: 'APPROVED' }).expect(200);
    expect((await vendor.get()).body.status).toBe('APPROVED');

    const row = await prisma.vendor.findUniqueOrThrow({
      where: { id: vendorId },
      include: { subscriptions: { include: { plan: true } }, verifications: true },
    });
    expect(row.subscriptions.map(({ plan }) => plan.code)).toEqual(['FREE']);
    expect(row.verifications[0]).toMatchObject({ decision: 'APPROVED' });
    expect(row.verifications[0]?.reviewedById).toBeTruthy();
    expect(
      await prisma.auditLog.count({ where: { action: 'vendor.approved', entityId: vendorId } }),
    ).toBe(1);
  });

  it('rejects with a reason the vendor can read, act on and submit again', async () => {
    const { vendor, vendorId } = await submitted();
    const reason = 'The ID photo is too blurred to read.';
    await decide(vendorId, { decision: 'REJECTED', reason }).expect(200);
    expect((await vendor.get()).body).toMatchObject({
      status: 'REJECTED',
      rejectionReason: reason,
    });

    await vendor.addDocument('ID_DOCUMENT').expect(201);
    await vendor.submit().expect(200);
    const { body } = await adminGet(`/vendor-applications/${vendorId}`).expect(200);
    expect(body.verifications.map((item: { decision: string }) => item.decision)).toEqual([
      'PENDING',
      'REJECTED',
    ]);
  });

  it('refuses a rejection without a reason', async () => {
    const { vendorId } = await submitted();
    await decide(vendorId, { decision: 'REJECTED' }).expect(400);
  });

  it('lets only one of two simultaneous decisions stand', async () => {
    const { vendorId } = await submitted();
    const results = await Promise.all([
      decide(vendorId, { decision: 'APPROVED' }),
      decide(vendorId, { decision: 'REJECTED', reason: 'Portfolio is not their own work.' }),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await prisma.auditLog.count({ where: { entityId: vendorId } })).toBe(1);
  });

  it('is closed to vendors', async () => {
    const { vendor, vendorId } = await submitted();
    await http().get('/v1/admin/vendor-applications').set(vendor.auth).expect(403);
    await http()
      .post(`/v1/admin/vendor-applications/${vendorId}/decision`)
      .set(vendor.auth)
      .send({ decision: 'APPROVED' })
      .expect(403);
  });
});

describe('uploaded photos', () => {
  it('lose their location and camera details, and are turned the right way up', async () => {
    const before = await sharp(PHONE_JPEG).metadata();
    expect(before.exif).toBeDefined();
    expect(before.orientation).toBe(6);
    expect(PHONE_JPEG.includes('TestPhone')).toBe(true);

    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    const { body } = await vendor.addPhoto(PHONE_JPEG).expect(201);
    const photo = (body as VendorApplication).portfolio.at(-1)!;
    const stored = Buffer.from(await (await fetch(photo.url)).arrayBuffer());

    const after = await sharp(stored).metadata();
    expect(after.format).toBe('jpeg');
    expect(after.exif).toBeUndefined();
    expect(after.orientation).toBeUndefined();
    // Stored 6 wide by 4 high and tagged to turn, so it is kept 4 wide by 6 high.
    expect([after.width, after.height]).toEqual([4, 6]);
    expect(stored.includes('TestPhone')).toBe(false);
  });

  it('are refused when the bytes only start like an image', async () => {
    const vendor = await newVendor();
    await vendor.saveProfile().expect(200);
    const { body } = await vendor.addPhoto(FAKE_PNG).expect(400);
    expect(body.error.code).toBe('UNSUPPORTED_FILE');
  });
});
