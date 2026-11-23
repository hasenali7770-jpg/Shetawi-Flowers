import { D, dec, roundHalfAway, toStored, type Dec, type DecInput } from './decimal';

/** Epley e1RM, stored at 2 dp. reps = 1 → weight; reps > 12 or < 1 → null. */
export function e1rm(weightKg: DecInput, reps: number): Dec | null {
  if (!Number.isInteger(reps) || reps < 1 || reps > 12) return null;
  const w = dec(weightKg);
  if (reps === 1) return toStored(w);
  return toStored(w.times(dec(1).plus(dec(reps).div(30))));
}

export interface TonnageSet {
  weightKg: DecInput;
  reps: number;
  warmup?: boolean;
  completed: boolean;
}
export function tonnage(sets: TonnageSet[]): Dec {
  return sets
    .filter((s) => s.completed && !s.warmup)
    .reduce<Dec>((a, s) => a.plus(dec(s.weightKg).times(s.reps)), dec(0));
}

/** Nearest multiple of step, ties away from zero. */
export function roundToStep(kg: DecInput, step: DecInput): Dec {
  const s = dec(step);
  if (s.lte(0)) throw new RangeError('step must be > 0');
  return roundHalfAway(dec(kg).div(s), 0).times(s);
}

/** Nearest available dumbbell; ties go to the heavier one; above the rack → heaviest. */
export function roundToAvailable(kg: DecInput, available: DecInput[]): Dec {
  if (!available.length) throw new RangeError('no dumbbells available');
  const target = dec(kg);
  const sorted = available.map(dec).sort((a, b) => a.cmp(b));
  let best = sorted[0]!;
  for (const a of sorted) {
    const d = a.minus(target).abs();
    const bd = best.minus(target).abs();
    if (d.lt(bd) || (d.eq(bd) && a.gt(best))) best = a;
  }
  return best;
}

export const deloadSets = (sets: number): number => Math.max(1, Math.ceil(sets * 0.5));

export const SET_SECONDS = 40;
export const TRANSITION_SECONDS = 60;
export interface DurationItem {
  sets: number;
  restSec: number;
}
export function sessionDurationSeconds(items: DurationItem[]): number {
  return items.reduce(
    (a, i) => a + i.sets * SET_SECONDS + Math.max(0, i.sets - 1) * i.restSec + TRANSITION_SECONDS,
    0,
  );
}
/** Minutes rounded to nearest 5 (half away from zero). */
export function sessionDurationMinutes(items: DurationItem[]): number {
  return roundHalfAway(new D(sessionDurationSeconds(items)).div(60).div(5), 0).times(5).toNumber();
}
