import { Global, Module } from '@nestjs/common';
import { RateLimitService } from './rate-limit.service.js';

/** The guard that applies limits is registered with the sign-in guards, after them. */
@Global()
@Module({ providers: [RateLimitService], exports: [RateLimitService] })
export class RateLimitModule {}
