import {
  type BookingList,
  CONTACT_PLACEHOLDER,
  MESSAGE_MAX_LENGTH,
  type MessageThread,
} from '@pbm/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MAILER, type MemoryMailer } from '../src/notifications/mailer.js';
import { MAX_ATTEMPTS, NotificationsService } from '../src/notifications/notifications.service.js';
import { type Auth, bookingFixture, CLIENT_PHONE } from './booking-fixture.js';
import { startTestApp } from './helpers.js';

const testApp = await startTestApp();
const { app, prisma, http } = testApp;
afterAll(() => app.close());

const mailer = app.get<MemoryMailer>(MAILER);
const outbox = app.get(NotificationsService);
let f: Awaited<ReturnType<typeof bookingFixture>>;

beforeAll(async () => {
  f = await bookingFixture(testApp);
});

beforeEach(async () => {
  await outbox.drain();
  mailer.sent.length = 0;
  mailer.failNext = 0;
});

const say = (reference: string, body: string, as: Auth) =>
  http().post(`/v1/bookings/${reference}/messages`).set(as).send({ body });
const thread = async (reference: string, as: Auth) =>
  (await http().get(`/v1/bookings/${reference}/messages`).set(as).expect(200))
    .body as MessageThread;
const list = async (as: Auth) =>
  ((await http().get('/v1/bookings').set(as).expect(200)).body as BookingList).items;

const LEAKY = 'Call me on 077 123 4567, or write to nadee.p@gmail.com or wa.me/94771234567';

describe('messages before and after confirmation', () => {
  it('hides contact details from both sides until the booking is confirmed', async () => {
    const reference = await f.bookingAt('ACCEPTED');
    const sent = await say(reference, LEAKY, f.client).expect(201);
    expect(sent.body).toMatchObject({ mine: true, from: 'CLIENT', masked: true });

    for (const as of [f.client, f.vendor]) {
      const view = await thread(reference, as);
      expect(view.contactsHidden).toBe(true);
      expect(view.items[0]!.body).toBe(
        `Call me on ${CONTACT_PLACEHOLDER}, or write to ${CONTACT_PLACEHOLDER} or ${CONTACT_PLACEHOLDER}`,
      );
      const raw = JSON.stringify(view);
      for (const leak of ['4567', 'gmail', 'wa.me', '94771234567']) expect(raw).not.toContain(leak);
    }
    // Stored as written, so confirmation can reveal it.
    const stored = await prisma.message.findFirstOrThrow({ where: { booking: { reference } } });
    expect(stored.body).toBe(LEAKY);

    await f.sendSlip(reference).expect(201);
    await f.act(reference, 'confirm', 'ACCEPTED', f.vendor).expect(200);
    const after = await thread(reference, f.vendor);
    expect(after).toMatchObject({ contactsHidden: false, canSend: true });
    expect(after.items[0]).toMatchObject({ body: LEAKY, masked: false, mine: false });
  });

  it('keeps the other side’s contact details out of every booking response before confirmation', async () => {
    const reference = await f.bookingAt('ACCEPTED');
    const vendorUser = f.demo.user;
    for (const [as, secrets] of [
      [f.vendor, [CLIENT_PHONE, 'nadee@example.test']],
      [f.client, [vendorUser.email, ...(vendorUser.phone ? [vendorUser.phone] : [])]],
    ] as const) {
      const responses = [
        await http().get(`/v1/bookings/${reference}`).set(as).expect(200),
        await http().get('/v1/bookings').set(as).expect(200),
        await http().get(`/v1/bookings/${reference}/messages`).set(as).expect(200),
      ];
      for (const response of responses) {
        for (const secret of secrets) expect(JSON.stringify(response.body)).not.toContain(secret);
      }
    }
  });

  it('marks messages read when the thread is opened and counts unread ones in the list', async () => {
    const reference = await f.bookingAt('REQUESTED');
    await say(reference, 'Hello, is the morning free?', f.vendor).expect(201);
    await say(reference, 'We can start at nine.', f.vendor).expect(201);

    const unread = (await list(f.client)).find((item) => item.reference === reference)!;
    expect(unread).toMatchObject({ unreadMessages: 2, depositSubmitted: false });
    expect(
      (await list(f.vendor)).find((item) => item.reference === reference)!.unreadMessages,
    ).toBe(0);

    // The sender sees no read receipt until the client opens the thread.
    expect((await thread(reference, f.vendor)).items.every((item) => item.readAt === null)).toBe(
      true,
    );
    const opened = await thread(reference, f.client);
    expect(opened.items.map((item) => item.mine)).toEqual([false, false]);
    expect(
      (await list(f.client)).find((item) => item.reference === reference)!.unreadMessages,
    ).toBe(0);
    expect((await thread(reference, f.vendor)).items.every((item) => item.readAt !== null)).toBe(
      true,
    );
  });

  it('keeps a closed booking’s thread readable but takes no new messages', async () => {
    const reference = await f.bookingAt('REQUESTED');
    await say(reference, 'Is the date free?', f.client).expect(201);
    await f.act(reference, 'decline', 'REQUESTED', f.vendor).expect(200);

    const view = await thread(reference, f.client);
    expect(view).toMatchObject({ canSend: false });
    expect(view.items).toHaveLength(1);
    const closed = await say(reference, 'Please?', f.client).expect(409);
    expect(closed.body.error.code).toBe('THREAD_CLOSED');
  });

  it('is not found for anyone outside the booking', async () => {
    const reference = await f.bookingAt('REQUESTED');
    await http().get(`/v1/bookings/${reference}/messages`).set(f.otherClient).expect(404);
    await say(reference, 'Hello', f.otherClient).expect(404);
    await http().get(`/v1/bookings/${reference}/messages`).expect(401);
  });

  it('rejects empty and overlong messages', async () => {
    const reference = await f.bookingAt('REQUESTED');
    await say(reference, '   ', f.client).expect(400);
    await say(reference, 'x'.repeat(MESSAGE_MAX_LENGTH + 1), f.client).expect(400);
  });
});

describe('email notifications', () => {
  const sentTo = (email: string) => mailer.sent.filter((item) => item.to === email);

  it('emails the other side at each step of a booking', async () => {
    const reference = await f.bookingAt('CONFIRMED');
    expect(await outbox.drain()).toBe(4);
    // Rows written in the same millisecond may go out in either order, so check
    // which emails each side got rather than their order.
    const subjects = (email: string) => sentTo(email).map((item) => item.subject);
    expect(subjects('vendor@example.test')).toHaveLength(2);
    expect(subjects('vendor@example.test')).toEqual(
      expect.arrayContaining([
        expect.stringContaining('New request'),
        expect.stringContaining('sent a deposit slip'),
      ]),
    );
    expect(subjects('nadee@example.test')).toHaveLength(2);
    expect(subjects('nadee@example.test')).toEqual(
      expect.arrayContaining([
        expect.stringContaining('accepted your booking'),
        expect.stringContaining('Confirmed: Demo Studio'),
      ]),
    );
    const confirmed = sentTo('nadee@example.test').find((item) =>
      item.subject.startsWith('Confirmed:'),
    )!;
    expect(confirmed.text).toContain(`/account/bookings/${reference}`);
    expect(confirmed.html).toContain(`/account/bookings/${reference}`);

    mailer.sent.length = 0;
    await f.act(reference, 'cancel', 'CONFIRMED', f.client).expect(200);
    await outbox.drain();
    expect(sentTo('vendor@example.test')).toHaveLength(1);
    expect(sentTo('vendor@example.test')[0]!.text).toContain('Nadee Perera cancelled');
  });

  it('tells the client when a request expires unanswered', async () => {
    const reference = await f.bookingAt('REQUESTED');
    await prisma.booking.update({
      where: { reference },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await list(f.client);
    await list(f.vendor);
    await outbox.drain();
    const expired = sentTo('nadee@example.test');
    expect(expired).toHaveLength(1);
    expect(expired[0]!.subject).toContain('expired');
  });

  it('sends one email per run of unread messages and never the message itself', async () => {
    const reference = await f.bookingAt('REQUESTED');
    await outbox.drain();
    mailer.sent.length = 0;

    await say(reference, 'The secret words are blue lotus', f.client).expect(201);
    await say(reference, 'And a second note', f.client).expect(201);
    await outbox.drain();
    expect(sentTo('vendor@example.test')).toHaveLength(1);
    const email = sentTo('vendor@example.test')[0]!;
    expect(email.subject).toContain(reference);
    expect(email.text + email.html).not.toContain('blue lotus');

    await thread(reference, f.vendor);
    await say(reference, 'Are you there?', f.client).expect(201);
    await outbox.drain();
    expect(sentTo('vendor@example.test')).toHaveLength(2);
  });

  it('sends each email once, however often it is added', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'nadee@example.test' } });
    const request = {
      recipientId: user.id,
      template: 'booking.completed' as const,
      cause: 'same-cause',
      data: {
        reference: 'SB-TEST22',
        eventDate: '2027-01-15',
        vendorName: 'Demo Studio',
        clientName: 'Nadee Perera',
        packageTitle: 'Birthday party, 3 hours',
        path: '/account/bookings/SB-TEST22',
      },
    };
    await prisma.$transaction((tx) => outbox.enqueue(tx, [request]));
    await prisma.$transaction((tx) => outbox.enqueue(tx, [request, request]));
    expect(await outbox.drain()).toBe(1);
    expect(mailer.sent).toHaveLength(1);
  });

  it('retries a failed send later and gives up after the last attempt', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'nadee@example.test' } });
    const data = {
      reference: 'SB-RETRY2',
      eventDate: '2027-01-15',
      vendorName: 'Demo Studio',
      clientName: 'Nadee Perera',
      packageTitle: 'Birthday party, 3 hours',
      path: '/account/bookings/SB-RETRY2',
    };
    await prisma.$transaction((tx) =>
      outbox.enqueue(tx, [
        { recipientId: user.id, template: 'booking.completed', cause: 'retry', data },
        { recipientId: user.id, template: 'booking.completed', cause: 'give-up', data },
      ]),
    );
    await prisma.emailOutbox.updateMany({
      where: { dedupeKey: { endsWith: `:give-up:${user.id}` } },
      data: { attempts: MAX_ATTEMPTS - 1 },
    });

    mailer.failNext = 2;
    expect(await outbox.drain()).toBe(0);
    const retry = await prisma.emailOutbox.findFirstOrThrow({
      where: { dedupeKey: { contains: ':retry:' } },
    });
    expect(retry).toMatchObject({ status: 'PENDING', attempts: 1 });
    expect(retry.lastError).toContain('did not answer');
    expect(retry.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    const gaveUp = await prisma.emailOutbox.findFirstOrThrow({
      where: { dedupeKey: { contains: ':give-up:' } },
    });
    expect(gaveUp).toMatchObject({ status: 'FAILED', attempts: MAX_ATTEMPTS });

    // Not due yet, so nothing goes out until the delay has passed.
    expect(await outbox.drain()).toBe(0);
    await prisma.emailOutbox.update({
      where: { id: retry.id },
      data: { nextAttemptAt: new Date() },
    });
    expect(await outbox.drain()).toBe(1);
    expect(await prisma.emailOutbox.findUniqueOrThrow({ where: { id: retry.id } })).toMatchObject({
      status: 'SENT',
      attempts: 2,
    });
  });
});
