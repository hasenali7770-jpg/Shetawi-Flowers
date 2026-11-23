import { randomBytes } from 'node:crypto';
import { v7 } from 'uuid';

export const uuid7 = (): string => v7();
/** URL-safe random token with `bytes` of entropy (QR tokens use 16 bytes → 22 chars). */
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
