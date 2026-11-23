/** Section 11.5 — timers are computed from timestamps, never counted. All values are epoch ms. */

export function sessionElapsedMs(startedAt: number, pausedMs: number, now: number, pausedAt: number | null = null): number {
  const end = pausedAt ?? now;
  return Math.max(0, end - startedAt - pausedMs);
}

export interface RestTimer {
  endsAt: number;
  /** When the local notification must fire; null when cancelled or already due. */
  notifyAt: number | null;
}

export function startRest(completedAt: number, restSec: number): RestTimer {
  const endsAt = completedAt + restSec * 1000;
  return { endsAt, notifyAt: endsAt };
}

export type RestAdjustment = '+30' | '-15' | 'skip';

export function adjustRest(timer: RestTimer, adj: RestAdjustment, now: number): RestTimer {
  if (adj === 'skip') return { endsAt: now, notifyAt: null };
  const delta = adj === '+30' ? 30_000 : -15_000;
  const endsAt = Math.max(now, timer.endsAt + delta);
  return { endsAt, notifyAt: endsAt > now ? endsAt : null };
}

export function restRemainingMs(timer: RestTimer, now: number): number {
  return Math.max(0, timer.endsAt - now);
}
export const restFinished = (timer: RestTimer, now: number): boolean => restRemainingMs(timer, now) === 0;
