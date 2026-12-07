import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiError } from '@pbm/shared';
import type { Response } from 'express';

/** Gives every failure one body, and keeps unexpected details in the log. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (!(exception instanceof HttpException)) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
      const body: ApiError = {
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
      };
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
      return;
    }

    const status = exception.getStatus();
    const payload = exception.getResponse();
    const fields = typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
    const body: ApiError = {
      error: {
        code: typeof fields.code === 'string' ? fields.code : (HttpStatus[status] ?? 'ERROR'),
        message: exception.message,
        ...(fields.details === undefined ? {} : { details: fields.details }),
      },
    };
    if (typeof fields.retryAfter === 'number') {
      response.setHeader('Retry-After', String(fields.retryAfter));
    }
    response.status(status).json(body);
  }
}
