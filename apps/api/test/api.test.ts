import { Controller, type INestApplication, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { attributeSets, buildAttributesSchema } from '@pbm/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDemoAccounts, seedReferenceData } from '../prisma/seed-data.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'integration-test-password';
const ADMIN_ORIGIN = 'http://localhost:5173';

// Stands in for the first admin write, so the origin rule is proved before one exists.
@Controller('probe')
class ProbeController {
  @Post()
  write() {
    return { ok: true };
  }
}

let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  }).compile();
  app = module.createNestApplication();
  setupApp(app);
  await app.init();
  prisma = app.get(PrismaService);
  await prisma.subscription.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();
  await seedReferenceData(prisma);
  await seedDemoAccounts(prisma, PASSWORD);
});

afterAll(() => app.close());

beforeEach(async () => {
  await prisma.user.updateMany({ data: { status: 'ACTIVE', tokenVersion: 0 } });
});

const http = () => request(app.getHttpServer());
const login = (email: string, password = PASSWORD) =>
  http().post('/v1/auth/login').send({ email, password });
const adminLogin = (email: string, password = PASSWORD) =>
  http().post('/v1/auth/admin/login').send({ email, password });
const me = (token: string) => http().get('/v1/auth/me').set('Authorization', `Bearer ${token}`);

async function adminCookie(): Promise<string> {
  const response = await adminLogin('admin@example.test').expect(200);
  return String(response.headers['set-cookie']?.[0]);
}

describe('sign-in', () => {
  it.each([
    ['client@example.test', 'CLIENT'],
    ['vendor@example.test', 'VENDOR'],
  ])('signs %s in to the web application', async (email, role) => {
    const { body } = await login(email).expect(200);
    expect(body.user).toMatchObject({ email, role });
    await me(body.accessToken).expect(200);
  });

  it('signs an admin in with a cookie that script cannot read', async () => {
    const cookie = await adminCookie();
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const { body } = await http().get('/v1/auth/me').set('Cookie', cookie).expect(200);
    expect(body.role).toBe('ADMIN');
  });

  it('never returns the password hash', async () => {
    const { text } = await login('client@example.test').expect(200);
    expect(text).not.toContain('scrypt');
  });

  it('gives the same answer for every kind of refusal', async () => {
    const wrongPassword = await login('client@example.test', 'wrong').expect(401);
    const unknown = await login('nobody@example.test').expect(401);
    const adminOnWeb = await login('admin@example.test').expect(401);
    const clientOnAdmin = await adminLogin('client@example.test').expect(401);
    await prisma.user.update({
      where: { email: 'client@example.test' },
      data: { status: 'SUSPENDED' },
    });
    const suspended = await login('client@example.test').expect(401);
    for (const other of [unknown, adminOnWeb, clientOnAdmin, suspended]) {
      expect(other.body).toEqual(wrongPassword.body);
    }
  });

  it('reports invalid input without reaching the database', async () => {
    const { body } = await login('not-an-email').expect(400);
    expect(body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('sessions', () => {
  it('ends at once when the account is suspended', async () => {
    const { body } = await login('client@example.test').expect(200);
    await prisma.user.update({
      where: { email: 'client@example.test' },
      data: { status: 'SUSPENDED' },
    });
    await me(body.accessToken).expect(401);
  });

  it('ends at once when the token version is raised', async () => {
    const { body } = await login('client@example.test').expect(200);
    await prisma.user.update({
      where: { email: 'client@example.test' },
      data: { tokenVersion: 1 },
    });
    await me(body.accessToken).expect(401);
  });

  it('refuses a token signed with another secret', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'client@example.test' } });
    const forged = await new JwtService().signAsync(
      { sub: user.id, ver: 0 },
      { secret: 'some-other-secret-that-is-long-enough', audience: 'web' },
    );
    await me(forged).expect(401);
  });

  it('refuses an admin token sent as a bearer token', async () => {
    const token = /pbm_admin=([^;]+)/.exec(await adminCookie())?.[1];
    await me(String(token)).expect(401);
  });

  it('refuses a write that carries the admin cookie from another origin', async () => {
    const cookie = await adminCookie();
    const write = () => http().post('/v1/probe').set('Cookie', cookie);
    await write().expect(403);
    await write().set('Origin', 'http://evil.example').expect(403);
    await write().set('Origin', ADMIN_ORIGIN).expect(201);
  });
});

describe('authorisation', () => {
  it('requires sign-in by default', async () => {
    await http().get('/v1/auth/me').expect(401);
    await http().get('/v1/admin/feature-flags').expect(401);
  });

  it.each(['client@example.test', 'vendor@example.test'])(
    'keeps %s out of admin endpoints',
    async (email) => {
      const { body } = await login(email).expect(200);
      await http()
        .get('/v1/admin/feature-flags')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(403);
    },
  );

  it('shows an admin that billing is off', async () => {
    const { body } = await http()
      .get('/v1/admin/feature-flags')
      .set('Cookie', await adminCookie())
      .set('Origin', ADMIN_ORIGIN)
      .expect(200);
    expect(body.items).toContainEqual(
      expect.objectContaining({ key: 'BILLING_ENABLED', enabled: false }),
    );
  });
});

describe('catalogue', () => {
  it('shows only the open categories', async () => {
    const { body } = await http().get('/v1/vendor-types/PHOTOGRAPHER/categories').expect(200);
    expect(body.items.map((item: { slug: string }) => item.slug)).toEqual([
      'family',
      'portrait',
      'corporate',
    ]);
    expect(await prisma.category.count({ where: { parentId: null } })).toBe(9);
  });

  it('lists the twenty-five districts', async () => {
    const { body } = await http().get('/v1/districts').expect(200);
    expect(body.items).toHaveLength(25);
  });

  it('answers 404 for a vendor type that does not exist', async () => {
    const { body } = await http().get('/v1/vendor-types/DJ/categories').expect(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('requires only attributes its set defines, in every category', async () => {
    const categories = await prisma.category.findMany({ include: { vendorType: true } });
    for (const { vendorType, requiredAttributes } of categories) {
      buildAttributesSchema(vendorType.attributeSet, requiredAttributes);
    }
    expect(Object.keys(attributeSets)).toContain('photography');
  });

  it('keeps an admin change when the seed runs again', async () => {
    const where = { slug: 'wedding' };
    await prisma.category.updateMany({ where, data: { isOpen: true, minPriceCents: 100 } });
    await seedReferenceData(prisma);
    const category = await prisma.category.findFirstOrThrow({ where });
    await prisma.category.updateMany({ where, data: { isOpen: false, minPriceCents: null } });
    expect(category).toMatchObject({ isOpen: true, minPriceCents: 100 });
  });
});

describe('database constraints', () => {
  it('allows one active subscription per vendor', async () => {
    const vendor = await prisma.vendor.findFirstOrThrow();
    const plan = await prisma.plan.findFirstOrThrow();
    await expect(
      prisma.subscription.create({ data: { vendorId: vendor.id, planId: plan.id } }),
    ).rejects.toThrow();
  });

  it('refuses a deposit above the price', async () => {
    const vendor = await prisma.vendor.findFirstOrThrow();
    const category = await prisma.category.findFirstOrThrow({ where: { slug: 'birthday' } });
    await expect(
      prisma.package.create({
        data: {
          vendorId: vendor.id,
          categoryId: category.id,
          title: 'Impossible deposit',
          priceCents: 100,
          depositCents: 101,
          attributes: {},
        },
      }),
    ).rejects.toThrow();
  });
});

it('reports health without sign-in', async () => {
  await http().get('/health').expect(200, { status: 'ok' });
});
