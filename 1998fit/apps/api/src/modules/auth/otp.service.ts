import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { normalizeEmail, normalizeIraqiPhone, type Locale } from '@1998fit/core';
import { ENV, type AppEnv } from '../../config/env';
import { Problem } from '../../common/errors';
import { SystemPrisma } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { generateOtp, hashOtp, safeEqualHex } from './crypto';
import { EMAIL_PROVIDER, SMS_PROVIDER, type EmailProvider, type SmsProvider } from './providers';

export type Channel = 'sms' | 'email';
export const OTP_RULES = {
  ttlSec: 5 * 60,
  maxAttempts: 5,
  lockSec: 15 * 60,
  perTarget: { limit: 3, windowSec: 10 * 60 },
  perIp: { limit: 10, windowSec: 60 * 60 },
} as const;

export function normalizeTarget(channel: Channel, raw: string): string | null {
  return channel === 'sms' ? normalizeIraqiPhone(raw) : normalizeEmail(raw);
}

@Injectable()
export class OtpService {
  constructor(
    @Inject(ENV) private readonly env: AppEnv,
    private readonly db: SystemPrisma,
    private readonly redis: RedisService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    @Inject(EMAIL_PROVIDER) private readonly email: EmailProvider,
  ) {}

  /**
   * Always resolves the same way for a valid-looking target (no account enumeration). Per-target throttling
   * and lockouts silently skip sending; per-IP throttling returns 429 (it reveals nothing about the target).
   */
  async request(channel: Channel, rawTarget: string, ip: string, locale: Locale): Promise<void> {
    const ipCount = await this.redis.hit(`otp:ip:${ip}`, OTP_RULES.perIp.windowSec);
    if (ipCount > this.env.OTP_REQUESTS_PER_IP_PER_HOUR) throw new Problem('RATE_LIMITED', HttpStatus.TOO_MANY_REQUESTS);
    const target = normalizeTarget(channel, rawTarget);
    if (!target) return; // invalid input is validated client-side; respond identically
    if (await this.redis.isSet(`otp:lock:${target}`)) return;
    const tCount = await this.redis.hit(`otp:target:${target}`, OTP_RULES.perTarget.windowSec);
    if (tCount > OTP_RULES.perTarget.limit) return;

    const code = generateOtp();
    await this.db.$transaction([
      // Any earlier open challenge for the target is superseded.
      this.db.otpChallenge.updateMany({ where: { target, consumedAt: null }, data: { consumedAt: new Date() } }),
      this.db.otpChallenge.create({
        data: { channel, target, codeHash: hashOtp(this.env.OTP_PEPPER, target, code), expiresAt: new Date(Date.now() + OTP_RULES.ttlSec * 1000), ip },
      }),
    ]);
    const msg = { target, code, locale };
    if (channel === 'sms') await this.sms.sendOtp(msg);
    else await this.email.sendOtp(msg);
  }

  /** Returns the normalized target on success; throws OTP_INVALID / OTP_LOCKED otherwise. */
  async verify(rawTarget: string, code: string): Promise<{ target: string; channel: Channel }> {
    const target = normalizeTarget('sms', rawTarget) ?? normalizeTarget('email', rawTarget);
    if (!target) throw new Problem('OTP_INVALID', HttpStatus.UNAUTHORIZED);
    if (await this.redis.isSet(`otp:lock:${target}`)) throw new Problem('OTP_LOCKED', HttpStatus.TOO_MANY_REQUESTS);

    const ch = await this.db.otpChallenge.findFirst({
      where: { target, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    const ok = !!ch && /^\d{6}$/.test(code) && safeEqualHex(ch.codeHash, hashOtp(this.env.OTP_PEPPER, target, code));
    if (!ch) {
      // Still compute a hash so timing does not reveal whether a challenge exists.
      hashOtp(this.env.OTP_PEPPER, target, code);
      throw new Problem('OTP_INVALID', HttpStatus.UNAUTHORIZED);
    }
    if (!ok) {
      const attempts = ch.attempts + 1;
      const locked = attempts >= OTP_RULES.maxAttempts;
      await this.db.otpChallenge.update({ where: { id: ch.id }, data: { attempts, consumedAt: locked ? new Date() : null } });
      if (locked) {
        await this.redis.setFlag(`otp:lock:${target}`, OTP_RULES.lockSec);
        throw new Problem('OTP_LOCKED', HttpStatus.TOO_MANY_REQUESTS);
      }
      throw new Problem('OTP_INVALID', HttpStatus.UNAUTHORIZED);
    }
    // Atomic consume: a concurrent verify of the same code cannot succeed twice.
    const consumed = await this.db.otpChallenge.updateMany({ where: { id: ch.id, consumedAt: null }, data: { consumedAt: new Date() } });
    if (consumed.count !== 1) throw new Problem('OTP_INVALID', HttpStatus.UNAUTHORIZED);
    return { target, channel: ch.channel as Channel };
  }
}
