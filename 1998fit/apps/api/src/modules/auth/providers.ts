import { Inject, Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { ENV, type AppEnv } from '../../config/env';

export interface OtpMessage {
  target: string;
  code: string;
  locale: 'ar' | 'en' | 'ckb';
}

export interface SmsProvider {
  sendOtp(msg: OtpMessage): Promise<void>;
}
export interface EmailProvider {
  sendOtp(msg: OtpMessage): Promise<void>;
}
export const SMS_PROVIDER = Symbol('SMS_PROVIDER');
export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');

/**
 * Development/staging SMS provider: keeps the last code per target in memory for tests and logs a
 * masked target. Refused at boot in production (config/env.ts). Real Iraqi SMS provider: TODO(human).
 */
@Injectable()
export class FakeSmsProvider implements SmsProvider {
  private readonly log = new Logger('FakeSMS');
  static readonly outbox = new Map<string, string>();
  async sendOtp({ target, code }: OtpMessage) {
    FakeSmsProvider.outbox.set(target, code);
    // Codes are printed ONLY by the fake provider, which cannot run in production.
    this.log.log(`OTP for ${target.slice(0, 6)}***${target.slice(-2)}: ${code}`);
  }
}

@Injectable()
export class FakeEmailProvider implements EmailProvider {
  static readonly outbox = new Map<string, string>();
  async sendOtp({ target, code }: OtpMessage) {
    FakeEmailProvider.outbox.set(target, code);
  }
}

const SUBJECT = { ar: 'رمز الدخول إلى 1998 FIT', en: 'Your 1998 FIT sign-in code', ckb: 'کۆدی چوونەژوورەوەی 1998 FIT' };
const BODY = {
  ar: (c: string) => `رمز الدخول: ${c}\nصالح لمدة 5 دقائق. لا تشاركه مع أحد.`,
  en: (c: string) => `Your code: ${c}\nValid for 5 minutes. Never share it.`,
  ckb: (c: string) => `کۆدەکەت: ${c}\nبۆ 5 خولەک کار دەکات. لەگەڵ کەس بەشی مەکە.`,
};

@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  private readonly transport: Transporter;
  constructor(@Inject(ENV) private readonly env: AppEnv) {
    this.transport = nodemailer.createTransport(env.SMTP_URL);
  }
  async sendOtp({ target, code, locale }: OtpMessage) {
    await this.transport.sendMail({ from: this.env.EMAIL_FROM, to: target, subject: SUBJECT[locale], text: BODY[locale](code) });
  }
}
