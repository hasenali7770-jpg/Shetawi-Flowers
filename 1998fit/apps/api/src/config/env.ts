import { z } from 'zod';

const Env = z
  .object({
    APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().url(),
    DATABASE_SYSTEM_URL: z.string().url(),
    REDIS_URL: z.string().url(),
    JWT_SECRET: z.string().min(32),
    OTP_PEPPER: z.string().min(32),
    ACCESS_TOKEN_TTL_SEC: z.coerce.number().int().positive().default(15 * 60),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
    SMS_PROVIDER: z.enum(['fake']).default('fake'),
    EMAIL_PROVIDER: z.enum(['smtp', 'fake']).default('fake'),
    SMTP_URL: z.string().optional(),
    EMAIL_FROM: z.string().default('1998 FIT <no-reply@1998fit.iq>'),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    PUBLIC_APP_URL: z.string().url().default('https://app.1998fit.iq'),
    // Section 15 defaults. Overridable only outside production (fixture-heavy e2e suites).
    AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(10),
    OTP_REQUESTS_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(10),
  })
  .superRefine((e, ctx) => {
    if (e.APP_ENV === 'production') {
      if (e.SMS_PROVIDER === 'fake') ctx.addIssue({ code: 'custom', path: ['SMS_PROVIDER'], message: 'fake SMS is not allowed in production' });
      if (e.AUTH_RATE_LIMIT_PER_MIN !== 10 || e.OTP_REQUESTS_PER_IP_PER_HOUR !== 10)
        ctx.addIssue({ code: 'custom', path: ['AUTH_RATE_LIMIT_PER_MIN'], message: 'rate limits are fixed by the security checklist in production' });
      if (/dev-only/.test(e.JWT_SECRET) || /dev-only/.test(e.OTP_PEPPER))
        ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'development secrets are not allowed in production' });
    }
    if (e.EMAIL_PROVIDER === 'smtp' && !e.SMTP_URL) ctx.addIssue({ code: 'custom', path: ['SMTP_URL'], message: 'required for smtp' });
  });

export type AppEnv = z.infer<typeof Env>;

/** Validated at boot (section 16): the process refuses to start with invalid configuration. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const r = Env.safeParse(source);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${msg}`);
  }
  return r.data;
}

export const ENV = Symbol('ENV');
