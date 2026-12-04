import { ConflictException, Injectable } from '@nestjs/common';
import {
  type BookingParty,
  CONTACT_VISIBLE_STATUSES,
  maskContactDetails,
  type MessageInput,
  type MessageThread,
  type MessageView,
  MESSAGING_OPEN_STATUSES,
  type SessionUser,
} from '@pbm/shared';
import { type BookingAccess, BookingsService } from '../bookings/bookings.service.js';
import type { Message } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * The thread on each booking. Messages are stored as written and masked every time
 * they are read until the booking is confirmed, so confirming reveals them without
 * rewriting anything, and nothing masked can reach a reader through another path.
 */
@Injectable()
export class MessagingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** The whole thread. Reading it marks the other side's messages as read. */
  async thread(user: SessionUser, reference: string): Promise<MessageThread> {
    const booking = await this.bookings.access(user, reference);
    await this.prisma.message.updateMany({
      where: { bookingId: booking.id, senderId: { not: user.id }, readAt: null },
      data: { readAt: new Date() },
    });
    const rows = await this.prisma.message.findMany({
      where: { bookingId: booking.id },
      orderBy: { createdAt: 'asc' },
    });
    const contactsHidden = !CONTACT_VISIBLE_STATUSES.includes(booking.status);
    return {
      items: rows.map((row) => this.toView(row, booking, contactsHidden)),
      canSend: MESSAGING_OPEN_STATUSES.includes(booking.status),
      contactsHidden,
    };
  }

  async send(user: SessionUser, reference: string, input: MessageInput): Promise<MessageView> {
    const booking = await this.bookings.access(user, reference);
    if (!MESSAGING_OPEN_STATUSES.includes(booking.status)) {
      throw new ConflictException({
        code: 'THREAD_CLOSED',
        message: 'This booking is closed. You can read the messages but not add to them',
      });
    }
    const message = await this.prisma.$transaction(async (tx) => {
      // One email per run of unread messages, so a quick back-and-forth does not
      // fill the other side's inbox.
      const waiting = await tx.message.count({
        where: { bookingId: booking.id, senderId: user.id, readAt: null },
      });
      const created = await tx.message.create({
        data: { bookingId: booking.id, senderId: user.id, body: input.body },
      });
      if (waiting === 0) {
        await this.notifications.enqueue(tx, [
          {
            recipientId: booking.other.userId,
            template: 'message.received',
            cause: created.id,
            data: { ...booking.emailToOther, actorName: booking.viewerName },
          },
        ]);
      }
      return created;
    });
    this.notifications.kick();
    return this.toView(message, booking, !CONTACT_VISIBLE_STATUSES.includes(booking.status));
  }

  private toView(row: Message, booking: BookingAccess, contactsHidden: boolean): MessageView {
    const mine = row.senderId === booking.viewerId;
    const otherParty: BookingParty = booking.party === 'CLIENT' ? 'VENDOR' : 'CLIENT';
    const { text, masked } = contactsHidden
      ? maskContactDetails(row.body)
      : { text: row.body, masked: false };
    return {
      id: row.id,
      from: mine ? booking.party : otherParty,
      mine,
      body: text,
      masked,
      at: row.createdAt.toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
    };
  }
}
