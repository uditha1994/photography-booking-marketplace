import { SetMetadata } from '@nestjs/common';
import type { Limit, Subject } from './limits.js';

export const RATE_LIMITS = 'rateLimits';
export type RateLimitRule = readonly [Limit, Subject];

/** Limits on a route, each counted by address, user or the email in the body. */
export const RateLimit = (...rules: RateLimitRule[]) => SetMetadata(RATE_LIMITS, rules);
