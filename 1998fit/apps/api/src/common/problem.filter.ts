import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Problem, PROBLEM_KEYS, type ProblemCode } from './errors';
import { localeFromHeader, t } from './i18n';

const STATUS_CODES: Partial<Record<number, ProblemCode>> = {
  400: 'VALIDATION',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION',
  429: 'RATE_LIMITED',
};

/** Every error leaves the API as RFC 9457 application/problem+json with a stable `code` and a localized title. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly log = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const locale = localeFromHeader(req.headers['accept-language']);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ProblemCode = 'INTERNAL';
    let extra: Record<string, unknown> = {};
    if (exception instanceof Problem) {
      status = exception.getStatus();
      code = exception.code;
      extra = exception.extra;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = STATUS_CODES[status] ?? 'INTERNAL';
      if (code === 'VALIDATION') {
        const body = exception.getResponse() as { message?: unknown };
        extra = { errors: body?.message };
      }
    } else {
      this.log.error(exception instanceof Error ? exception.stack : String(exception));
    }
    res
      .status(status)
      .type('application/problem+json')
      .json({
        type: `https://docs.1998fit.iq/problems/${code.toLowerCase().replace(/_/g, '-')}`,
        title: t(locale, PROBLEM_KEYS[code]),
        status,
        code,
        instance: req.originalUrl,
        ...extra,
      });
  }
}
