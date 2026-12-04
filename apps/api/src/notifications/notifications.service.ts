import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import type { EmailOutbox, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MAILER, type Mailer } from './mailer.js';
import {
  BookingEmailData,
  type EmailTemplate,
  EmailTemplate as Templates,
  renderEmail,
} from './templates.js';

export interface EmailRequest {
  recipientId: string;
  template: EmailTemplate;
  data: BookingEmailData;
  /** The cause, unique per recipient: a repeat of the same key sends nothing. */
  cause: string;
}

/** Attempts before an email is given up on. */
export const MAX_ATTEMPTS = 6;
const BATCH = 20;
/** A claimed row is left alone this long, in case the worker that took it stops. */
const LEASE_MS = 5 * 60 * 1000;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 4 * 60 * 60_000];

/**
 * Email through a transactional outbox. Callers add rows inside their own
 * transaction, so an email exists only if its change was saved. A worker in this
 * process sends them, claiming rows with SKIP LOCKED so several API instances can
 * run side by side, and retries with a growing delay.
 */
@Injectable()
export class NotificationsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private timer?: NodeJS.Timeout;
  private draining?: Promise<number>;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onApplicationBootstrap() {
    if (this.env.EMAIL_POLL_MS > 0) {
      this.timer = setInterval(() => void this.kick(), this.env.EMAIL_POLL_MS);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    clearInterval(this.timer);
    this.mailer.close();
  }

  /** Adds email to the outbox, inside the caller's transaction. */
  async enqueue(tx: Prisma.TransactionClient, requests: EmailRequest[]): Promise<void> {
    if (requests.length === 0) return;
    await tx.emailOutbox.createMany({
      data: requests.map((request) => ({
        recipientId: request.recipientId,
        template: request.template,
        data: BookingEmailData.parse(request.data),
        dedupeKey: `${request.template}:${request.cause}:${request.recipientId}`,
      })),
      skipDuplicates: true,
    });
  }

  /** Starts sending now rather than at the next poll. Does nothing with the worker off. */
  kick(): void {
    if (this.env.EMAIL_POLL_MS === 0) return;
    void this.drain().catch((error: unknown) =>
      this.logger.error(`Outbox run failed: ${String(error)}`),
    );
  }

  /** Sends everything that is due. Runs one at a time in this process. Returns the count sent. */
  drain(): Promise<number> {
    this.draining ??= this.sendDue().finally(() => {
      this.draining = undefined;
    });
    return this.draining;
  }

  private async sendDue(): Promise<number> {
    let sent = 0;
    for (;;) {
      const rows = await this.claim();
      if (rows.length === 0) return sent;
      for (const row of rows) {
        if (await this.deliver(row)) sent += 1;
      }
    }
  }

  /** Takes a batch of due rows and pushes their next attempt past the lease. */
  private claim(): Promise<EmailOutbox[]> {
    // Times come from this process, as every nextAttemptAt is written from it.
    const now = new Date();
    const leaseUntil = new Date(now.getTime() + LEASE_MS);
    return this.prisma.$queryRaw<EmailOutbox[]>`
      UPDATE "EmailOutbox"
      SET "attempts" = "attempts" + 1, "nextAttemptAt" = ${leaseUntil}
      WHERE "id" IN (
        SELECT "id" FROM "EmailOutbox"
        WHERE "status" = 'PENDING' AND "nextAttemptAt" <= ${now}
        ORDER BY "nextAttemptAt", "createdAt"
        LIMIT ${BATCH}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *`;
  }

  private async deliver(row: EmailOutbox): Promise<boolean> {
    try {
      const recipient = await this.prisma.user.findUniqueOrThrow({
        where: { id: row.recipientId },
      });
      if (recipient.status !== 'ACTIVE') {
        await this.finish(row, 'FAILED', 'The recipient is not active');
        return false;
      }
      const email = renderEmail(
        Templates.parse(row.template),
        BookingEmailData.parse(row.data),
        recipient.name,
        this.env.WEB_ORIGIN,
      );
      await this.mailer.send({ to: recipient.email, ...email });
      await this.finish(row, 'SENT');
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (row.attempts >= MAX_ATTEMPTS) {
        this.logger.error(`Gave up on email ${row.id}: ${message}`);
        await this.finish(row, 'FAILED', message);
      } else {
        const delay = RETRY_DELAYS_MS[Math.min(row.attempts - 1, RETRY_DELAYS_MS.length - 1)]!;
        await this.prisma.emailOutbox.update({
          where: { id: row.id },
          data: { nextAttemptAt: new Date(Date.now() + delay), lastError: message.slice(0, 500) },
        });
      }
      return false;
    }
  }

  private async finish(row: EmailOutbox, status: 'SENT' | 'FAILED', error?: string) {
    await this.prisma.emailOutbox.update({
      where: { id: row.id },
      data: {
        status,
        sentAt: status === 'SENT' ? new Date() : null,
        lastError: error?.slice(0, 500) ?? null,
      },
    });
  }
}
