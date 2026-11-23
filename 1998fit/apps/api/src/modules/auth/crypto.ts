import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/** 6-digit code from a CSPRNG (section 15). */
export const generateOtp = (): string => String(randomInt(0, 1_000_000)).padStart(6, '0');

/** HMAC-SHA256(pepper, target:code) — the code itself is never stored. */
export const hashOtp = (pepper: string, target: string, code: string): string =>
  createHmac('sha256', pepper).update(`${target}:${code}`).digest('hex');

export function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}

export const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');
