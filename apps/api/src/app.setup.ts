import type { INestApplication } from '@nestjs/common';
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
  app.setGlobalPrefix('v1', { exclude: ['health'] });
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
}
