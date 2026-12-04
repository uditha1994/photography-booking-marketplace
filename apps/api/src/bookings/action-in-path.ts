import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** The last segment of the request path, which names the booking action. */
export const ActionInPath = createParamDecorator((_: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<Request>().path.split('/').filter(Boolean).at(-1),
);
