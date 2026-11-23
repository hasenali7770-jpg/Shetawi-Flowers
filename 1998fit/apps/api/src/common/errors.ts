import { HttpException, HttpStatus } from '@nestjs/common';

/** Stable problem codes → i18n keys in packages/i18n (section 8: RFC 9457 with stable code + localized title). */
export const PROBLEM_KEYS = {
  OTP_INVALID: 'errorOtpInvalid',
  OTP_LOCKED: 'errorOtpLocked',
  RATE_LIMITED: 'errorRateLimited',
  UNAUTHORIZED: 'errorUnauthorized',
  FORBIDDEN: 'errorForbidden',
  NOT_FOUND: 'errorNotFound',
  VALIDATION: 'errorValidation',
  CONFLICT: 'errorConflict',
  INTERNAL: 'errorInternal',
  INVITE_INVALID: 'errorInviteInvalid',
  INVITE_MISMATCH: 'errorInviteMismatch',
  UNDERAGE: 'errorUnderage',
} as const;
export type ProblemCode = keyof typeof PROBLEM_KEYS;

export class Problem extends HttpException {
  constructor(
    public readonly code: ProblemCode,
    status: HttpStatus,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(code, status);
  }
}

export const forbidden = () => new Problem('FORBIDDEN', HttpStatus.FORBIDDEN);
export const notFound = () => new Problem('NOT_FOUND', HttpStatus.NOT_FOUND);
export const unauthorized = () => new Problem('UNAUTHORIZED', HttpStatus.UNAUTHORIZED);
export const conflict = () => new Problem('CONFLICT', HttpStatus.CONFLICT);
export const validation = (errors: unknown) => new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors });
