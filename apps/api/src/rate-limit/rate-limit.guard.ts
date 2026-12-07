import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../common/decorators.js';
import { RATE_LIMITS, type RateLimitRule } from './rate-limit.decorator.js';
import { emailSubject, RateLimitService } from './rate-limit.service.js';

/**
 * Applies the limits a route declares. Registered after the sign-in guard, so a
 * limit by user counts the signed-in user.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limits: RateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rules = this.reflector.getAllAndOverride<RateLimitRule[] | undefined>(RATE_LIMITS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rules || !this.limits.enabled) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    for (const [limit, by] of rules) {
      const subject = subjectOf(request, by);
      if (subject) await this.limits.hit(limit, subject);
    }
    return true;
  }
}

function subjectOf(request: AuthenticatedRequest, by: RateLimitRule[1]): string | null {
  if (by === 'user') return request.user?.id ?? null;
  if (by === 'ip') return request.ip ?? null;
  const body: unknown = request.body;
  const email =
    typeof body === 'object' && body !== null ? (body as Record<string, unknown>).email : null;
  return typeof email === 'string' && email.trim() !== '' ? emailSubject(email) : null;
}
