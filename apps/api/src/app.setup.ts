import type { INestApplication } from '@nestjs/common';
import type { ApiError } from '@pbm/shared';
import type { Express, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ErrorFilter } from './common/error.filter.js';
import { ENV, type Env } from './config/env.js';

/** Shared by the server and the integration tests, so both run the same pipeline. */
export function setupApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: [env.WEB_ORIGIN, env.ADMIN_ORIGIN], credentials: true });
  app.setGlobalPrefix('v1', { exclude: ['/', 'health'] });
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
}

/**
 * Nest answers unknown paths only under the global prefix. Called after `init`, this
 * gives every other unknown path the same error body instead of an HTML page.
 */
export function addNotFoundFallback(app: INestApplication): void {
  const express = app.getHttpAdapter().getInstance() as Express;
  express.use((request: Request, response: Response) => {
    const body: ApiError = {
      error: { code: 'NOT_FOUND', message: `Cannot ${request.method} ${request.path}` },
    };
    response.status(404).json(body);
  });
}
