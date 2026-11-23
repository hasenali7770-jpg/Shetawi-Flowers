import Decimal from 'decimal.js';

/**
 * Isolated Decimal constructor so the global Decimal config is never mutated by other packages.
 * Precision 40 is far beyond anything we store; rounding mode is applied explicitly where needed.
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Dec = InstanceType<typeof D>;
export type DecInput = Dec | string | number;

export const dec = (v: DecInput): Dec => (v instanceof D ? v : new D(v));

/** Round half away from zero (ROUND_HALF_UP in decimal.js rounds away from zero for .5). */
export function roundHalfAway(v: DecInput, dp = 0): Dec {
  return dec(v).toDecimalPlaces(dp, D.ROUND_HALF_UP);
}

/** Storage rounding: 2 dp, half away from zero. */
export const toStored = (v: DecInput): Dec => roundHalfAway(v, 2);
/** Display rounding: integer, half away from zero. */
export const toDisplay = (v: DecInput): number => roundHalfAway(v, 0).toNumber();
/** Fixed 2-dp string for storage. */
export const storedString = (v: DecInput): string => toStored(v).toFixed(2);
