import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { SessionUser, UserRole } from '@pbm/shared';
import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: SessionUser;
}

export const IS_PUBLIC = 'isPublic';
/** Opens a route to signed-out callers. Every other route requires sign-in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().user;
});
