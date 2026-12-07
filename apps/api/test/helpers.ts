import { type INestApplication, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDemoAccounts, seedReferenceData } from '../prisma/seed-data.js';
import { AppModule } from '../src/app.module.js';
import { ENV, type Env, loadEnv } from '../src/config/env.js';
import { addNotFoundFallback, setupApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export const PASSWORD = 'integration-test-password';
export const ADMIN_ORIGIN = 'http://localhost:5173';

/** A running application on an empty, freshly seeded test database. */
export async function startTestApp(controllers: Type[] = [], env: Partial<Env> = {}) {
  const module = await Test.createTestingModule({ imports: [AppModule], controllers })
    .overrideProvider(ENV)
    .useValue({ ...loadEnv(), ...env })
    .compile();
  const app: INestApplication = module.createNestApplication();
  setupApp(app);
  await app.init();
  addNotFoundFallback(app);

  const prisma = app.get(PrismaService);
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const names = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${names} CASCADE`);
  await seedReferenceData(prisma);
  await seedDemoAccounts(prisma, PASSWORD);

  const http = () => request(app.getHttpServer());
  const login = (email: string, password = PASSWORD) =>
    http().post('/v1/auth/login').send({ email, password });
  const adminLogin = (email: string, password = PASSWORD) =>
    http().post('/v1/auth/admin/login').send({ email, password });
  const adminCookie = async () => {
    const response = await adminLogin('admin@example.test').expect(200);
    return String(response.headers['set-cookie']?.[0]);
  };
  return { app, prisma, http, login, adminLogin, adminCookie };
}
