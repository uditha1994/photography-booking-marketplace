import { createHash } from 'node:crypto';
import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Limit } from './limits.js';

/** How long a window's row is kept after it ends. Longer than any window. */
const KEEP_MS = 24 * 60 * 60 * 1000;
const SWEEP_MS = 10 * 60 * 1000;

/** 429 with the seconds until the window ends, which the error filter sends as Retry-After. */
export class TooManyRequests extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    super(
      {
        code: 'RATE_LIMITED',
        message: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}`,
        retryAfter: retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/** An email address as it goes into a key: the same for any spelling, and not readable. */
export function emailSubject(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 32);
}

/**
 * Fixed-window counters in PostgreSQL. One statement adds the hit and reads the
 * count, so several API instances share the same limits without Redis.
 */
@Injectable()
export class RateLimitService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RateLimitService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  get enabled(): boolean {
    return this.env.RATE_LIMITS === 'on';
  }

  onApplicationBootstrap() {
    if (!this.enabled) return;
    this.timer = setInterval(() => void this.sweep(), SWEEP_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Counts one request. Throws 429 once the subject is over the limit in this window. */
  async hit(limit: Limit, subject: string, now: Date = new Date()): Promise<void> {
    if (!this.enabled) return;
    const windowMs = limit.windowSeconds * 1000;
    const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
    const key = `${limit.name}:${subject}`;
    const [row] = await this.prisma.$queryRaw<{ hits: number }[]>`
      INSERT INTO "RateLimitHit" ("key", "windowStart", "hits")
      VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT ("key", "windowStart")
      DO UPDATE SET "hits" = "RateLimitHit"."hits" + 1
      RETURNING "hits"`;
    if (row && row.hits > limit.max) {
      const left = windowStart.getTime() + windowMs - now.getTime();
      throw new TooManyRequests(Math.ceil(left / 1000));
    }
  }

  /** Deletes windows that ended long ago. */
  async sweep(now: Date = new Date()): Promise<number> {
    try {
      const { count } = await this.prisma.rateLimitHit.deleteMany({
        where: { windowStart: { lt: new Date(now.getTime() - KEEP_MS) } },
      });
      return count;
    } catch (error) {
      this.logger.error(`Rate limit sweep failed: ${String(error)}`);
      return 0;
    }
  }
}
