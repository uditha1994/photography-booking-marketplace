import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type AuthenticatedRequest, IS_PUBLIC } from '../common/decorators.js';
import { ENV, type Env } from '../config/env.js';
import { AuthService } from './auth.service.js';

export const ADMIN_COOKIE = 'pbm_admin';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const bearer = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const cookie: unknown = request.cookies?.[ADMIN_COOKIE];

    let user = null;
    if (bearer) {
      user = await this.auth.authenticate(bearer, 'web');
    } else if (typeof cookie === 'string') {
      // A browser attaches the cookie by itself, so a write must prove its origin.
      if (
        !SAFE_METHODS.has(request.method) &&
        request.headers.origin !== new URL(this.env.ADMIN_ORIGIN).origin
      ) {
        throw new ForbiddenException({ code: 'BAD_ORIGIN', message: 'Request origin not allowed' });
      }
      user = await this.auth.authenticate(cookie, 'admin');
    }

    if (!user) {
      throw new UnauthorizedException({ code: 'NOT_SIGNED_IN', message: 'Sign in to continue' });
    }
    request.user = user;
    return true;
  }
}
