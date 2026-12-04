import { addDays, todayInSriLanka } from '@pbm/shared';
import { expect } from 'vitest';
import { PASSWORD, type startTestApp } from './helpers.js';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;
export type Auth = { Authorization: string };
export const bearer = (token: string): Auth => ({ Authorization: `Bearer ${token}` });

// The smallest content that is still a PNG by its signature.
export const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('slip'),
]);

export const CLIENT_PHONE = '0712345678';

/**
 * Demo Studio with one published package, a client account, and helpers that move
 * bookings through the API the way people would.
 */
export async function bookingFixture({ prisma, http, login }: TestApp) {
  const demo = await prisma.vendor.findUniqueOrThrow({
    where: { slug: 'demo-studio' },
    include: { user: true },
  });
  const birthday = await prisma.category.findFirstOrThrow({ where: { slug: 'birthday' } });
  const pkg = await prisma.package.create({
    data: {
      vendorId: demo.id,
      categoryId: birthday.id,
      title: 'Birthday party, 3 hours',
      priceCents: 3_200_000,
      depositCents: 800_000,
      attributes: {
        hours: 3,
        shooters: 1,
        editedImages: 150,
        rawDelivery: true,
        albumIncluded: false,
        droneIncluded: false,
        videoIncluded: false,
        travelRadiusKm: 25,
        turnaroundDays: 7,
      },
      status: 'PUBLISHED',
    },
  });
  const vendor = bearer((await login('vendor@example.test').expect(200)).body.accessToken);

  const signUp = async (email: string) => {
    const { body } = await http()
      .post('/v1/auth/register/client')
      .send({ name: 'Nadee Perera', email, phone: CLIENT_PHONE, password: PASSWORD })
      .expect(201);
    return bearer(body.accessToken);
  };
  const client = await signUp('nadee@example.test');
  const otherClient = await signUp('someone@example.test');

  let day = addDays(todayInSriLanka(), 30);
  const request = (as = client) =>
    http()
      .post('/v1/bookings')
      .set(as)
      .send({
        packageId: pkg.id,
        eventDate: (day = addDays(day, 1)),
        district: 'colombo',
        venue: 'Galle Face',
      });

  const act = (reference: string, action: string, from: string, as: Auth) =>
    http().post(`/v1/bookings/${reference}/${action}`).set(as).send({ from });

  const sendSlip = (reference: string) =>
    http()
      .post(`/v1/bookings/${reference}/deposits`)
      .set(client)
      .field({ amountCents: '800000', paidOn: todayInSriLanka() })
      .attach('slip', PNG, 'slip.png');

  async function bookingAt(status: 'REQUESTED' | 'ACCEPTED' | 'CONFIRMED'): Promise<string> {
    const { body } = await request().expect(201);
    if (status === 'REQUESTED') return body.reference;
    await act(body.reference, 'accept', 'REQUESTED', vendor).expect(200);
    if (status === 'ACCEPTED') return body.reference;
    await sendSlip(body.reference).expect(201);
    await act(body.reference, 'confirm', 'ACCEPTED', vendor).expect(200);
    return body.reference;
  }

  expect(demo.user.email).toBe('vendor@example.test');
  return { demo, pkg, vendor, client, otherClient, request, act, sendSlip, bookingAt };
}
