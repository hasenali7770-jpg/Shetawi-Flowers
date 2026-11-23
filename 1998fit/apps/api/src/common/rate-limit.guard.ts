import { CanActivate, ExecutionContext, HttpStatus, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ENV, type AppEnv } from '../config/env';
import { Problem } from './errors';
import { RedisService } from '../modules/redis/redis.service';
import type { AuthedRequest } from './auth';

export interface RateLimitSpec {
  bucket: string;
  limit: number;
  windowSec: number;
  by: 'ip' | 'user';
}
const KEY = 'rateLimit';
export const RateLimit = (spec: RateLimitSpec) => SetMetadata(KEY, spec);

/** Section 15 rate limits (Redis fixed window): auth 10/min/IP, writes 120/min/user, uploads 30/hour/user. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest & Request>();
    let spec = this.reflector.getAllAndOverride<RateLimitSpec>(KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!spec && req.actor && req.method !== 'GET') spec = { bucket: 'writes', limit: 120, windowSec: 60, by: 'user' };
    if (!spec) return true;
    const who = spec.by === 'user' ? (req.actor?.userId ?? req.ip) : req.ip;
    const limit = spec.bucket === 'auth' ? this.env.AUTH_RATE_LIMIT_PER_MIN : spec.limit;
    const n = await this.redis.hit(`rl:${spec.bucket}:${who}`, spec.windowSec);
    if (n > limit) throw new Problem('RATE_LIMITED', HttpStatus.TOO_MANY_REQUESTS);
    return true;
  }
}
