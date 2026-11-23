import { loadEnv } from '../../src/config/env';
import { generateOtp, hashOtp, safeEqualHex } from '../../src/modules/auth/crypto';
import { ageOn } from '../../src/modules/users/age';
import { normalizeTarget } from '../../src/modules/auth/otp.service';

const base = {
  DATABASE_URL: 'postgresql://a:b@localhost:5432/x',
  DATABASE_SYSTEM_URL: 'postgresql://a:b@localhost:5432/x',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'x'.repeat(32),
  OTP_PEPPER: 'y'.repeat(32),
};

describe('env validation (section 16)', () => {
  it('accepts a valid development config', () => expect(loadEnv(base).APP_ENV).toBe('development'));
  it('rejects missing secrets', () => expect(() => loadEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/));
  it('refuses the fake SMS provider in production', () => expect(() => loadEnv({ ...base, APP_ENV: 'production' })).toThrow(/fake SMS/));
  it('refuses dev secrets and relaxed rate limits in production', () => {
    expect(() => loadEnv({ ...base, APP_ENV: 'production', JWT_SECRET: 'dev-only-' + 'x'.repeat(30) })).toThrow();
    expect(() => loadEnv({ ...base, APP_ENV: 'production', AUTH_RATE_LIMIT_PER_MIN: '1000' })).toThrow();
  });
});

describe('OTP crypto (section 15)', () => {
  it('generates 6-digit codes', () => {
    for (let i = 0; i < 200; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });
  it('hash depends on pepper, target and code', () => {
    const h = hashOtp('p'.repeat(32), '+9647701234567', '123456');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toBe(hashOtp('q'.repeat(32), '+9647701234567', '123456'));
    expect(h).not.toBe(hashOtp('p'.repeat(32), '+9647701234568', '123456'));
    expect(safeEqualHex(h, hashOtp('p'.repeat(32), '+9647701234567', '123456'))).toBe(true);
    expect(safeEqualHex(h, h.slice(0, 62))).toBe(false);
  });
  it('normalises targets per channel', () => {
    expect(normalizeTarget('sms', '0770 123 4567')).toBe('+9647701234567');
    expect(normalizeTarget('email', ' A@B.iq ')).toBe('a@b.iq');
    expect(normalizeTarget('sms', 'a@b.iq')).toBeNull();
  });
});

describe('age gate', () => {
  const today = new Date('2026-11-22T12:00:00Z');
  it.each([
    ['2008-11-22', 18],
    ['2008-11-23', 17],
    ['1998-01-01', 28],
  ])('%s → %i', (d, age) => expect(ageOn(new Date(`${d}T00:00:00Z`), today)).toBe(age));
});
