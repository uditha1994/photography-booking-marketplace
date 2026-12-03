import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedDemoAccounts, seedDemoMarketplace, seedReferenceData } from './seed-data.js';

const { DATABASE_URL, SEED_DEMO, SEED_DEMO_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: DATABASE_URL }),
});

try {
  await seedReferenceData(prisma);
  if (SEED_DEMO === 'true') {
    if (!SEED_DEMO_PASSWORD) throw new Error('SEED_DEMO needs SEED_DEMO_PASSWORD');
    await seedDemoAccounts(prisma, SEED_DEMO_PASSWORD);
    await seedDemoMarketplace(prisma, SEED_DEMO_PASSWORD);
  }
} finally {
  await prisma.$disconnect();
}
