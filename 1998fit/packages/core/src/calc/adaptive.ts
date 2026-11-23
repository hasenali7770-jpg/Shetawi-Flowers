import { dec, roundHalfAway, type DecInput } from './decimal';
import { CALORIE_FLOOR, carbsFor, type Goal, type Sex } from './calorie';

export type AdaptiveSignal = 'NONE' | 'ON_TRACK' | 'SLOW' | 'FAST' | 'OFF_HIGH' | 'OFF_LOW';
export type AdaptiveStatus = 'CHANGE' | 'NO_CHANGE' | 'INSUFFICIENT_DATA';

export interface MacroGoal {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface AdaptiveInput {
  goal: Goal;
  sex: Sex;
  weightKg: DecInput;
  current: MacroGoal;
  weighInsPrev: DecInput[];
  weighInsThis: DecInput[];
  nutritionDaysLogged: number;
  previousSignal: AdaptiveSignal;
  /** ISO date (yyyy-mm-dd) of the last applied change, or null. */
  lastChangeDate: string | null;
  /** ISO date (yyyy-mm-dd) of this check. */
  today: string;
}

export interface AdaptiveResult {
  status: AdaptiveStatus;
  /** % per week rounded to 3 dp, or null when data is insufficient. */
  rate: string | null;
  signal: AdaptiveSignal;
  deltaKcal: number;
  goal: MacroGoal;
}

export const ADAPTIVE_RULES = {
  minWeighInsPerWeek: 4,
  minNutritionDays: 5,
  minDaysBetweenChanges: 14,
  minFatGPerKg: '0.6',
} as const;

const avg = (xs: DecInput[]) => xs.reduce<ReturnType<typeof dec>>((a, x) => a.plus(dec(x)), dec(0)).div(xs.length);

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

function classify(goal: Goal, rate: ReturnType<typeof dec>): AdaptiveSignal {
  switch (goal) {
    case 'FAT_LOSS':
      if (rate.gt('-0.25')) return 'SLOW';
      if (rate.lt('-1.25')) return 'FAST';
      return 'ON_TRACK';
    case 'MUSCLE_GAIN':
      if (rate.lt('0.10')) return 'SLOW';
      if (rate.gt('0.75')) return 'FAST';
      return 'ON_TRACK';
    default:
      if (rate.gt('0.5')) return 'OFF_HIGH';
      if (rate.lt('-0.5')) return 'OFF_LOW';
      return 'ON_TRACK';
  }
}

function deltaFor(goal: Goal, signal: AdaptiveSignal, prev: AdaptiveSignal): number {
  const twice = signal === prev;
  switch (goal) {
    case 'FAT_LOSS':
      if (signal === 'SLOW' && twice) return -150;
      if (signal === 'FAST') return 150;
      return 0;
    case 'MUSCLE_GAIN':
      if (signal === 'SLOW' && twice) return 150;
      if (signal === 'FAST') return -150;
      return 0;
    default:
      if (signal === 'OFF_HIGH' && twice) return -100;
      if (signal === 'OFF_LOW' && twice) return 100;
      return 0;
  }
}

/** Protein fixed; carbs absorb the change first, then fat (never below 0.6 g/kg). */
export function redistributeMacros(targetKcal: number, current: MacroGoal, weightKg: DecInput): MacroGoal {
  const proteinG = current.proteinG;
  const carbsRaw = dec(targetKcal).minus(proteinG * 4).minus(current.fatG * 9).div(4);
  if (carbsRaw.gte(0)) {
    return { kcal: targetKcal, proteinG, fatG: current.fatG, carbsG: carbsFor(targetKcal, proteinG, current.fatG) };
  }
  const minFat = roundHalfAway(dec(weightKg).times(ADAPTIVE_RULES.minFatGPerKg), 0).toNumber();
  const fatFromKcal = roundHalfAway(dec(targetKcal).minus(proteinG * 4).div(9), 0).toNumber();
  return { kcal: targetKcal, proteinG, carbsG: 0, fatG: Math.max(minFat, fatFromKcal) };
}

/** Section 11.2 weekly adaptive adjustment. Pure; the job decides whether to apply or suggest. */
export function adaptiveAdjust(input: AdaptiveInput): AdaptiveResult {
  const unchanged = { ...input.current };
  if (
    input.weighInsPrev.length < ADAPTIVE_RULES.minWeighInsPerWeek ||
    input.weighInsThis.length < ADAPTIVE_RULES.minWeighInsPerWeek ||
    input.nutritionDaysLogged < ADAPTIVE_RULES.minNutritionDays
  ) {
    return { status: 'INSUFFICIENT_DATA', rate: null, signal: 'NONE', deltaKcal: 0, goal: unchanged };
  }
  const prevAvg = avg(input.weighInsPrev);
  const rate = avg(input.weighInsThis).minus(prevAvg).div(prevAvg).times(100);
  const rateStr = roundHalfAway(rate, 3).toFixed(3);
  const signal = classify(input.goal, rate);
  let delta = deltaFor(input.goal, signal, input.previousSignal);
  const tooSoon =
    input.lastChangeDate !== null &&
    daysBetween(input.lastChangeDate, input.today) < ADAPTIVE_RULES.minDaysBetweenChanges;
  if (delta === 0 || tooSoon) {
    return { status: 'NO_CHANGE', rate: rateStr, signal, deltaKcal: 0, goal: unchanged };
  }
  const floor = CALORIE_FLOOR[input.sex];
  let newKcal = input.current.kcal + delta;
  // Never cut below the floor; a goal already below it (specialist-set) is never cut further.
  if (newKcal < floor) newKcal = input.current.kcal < floor ? input.current.kcal : floor;
  delta = newKcal - input.current.kcal;
  if (delta === 0) return { status: 'NO_CHANGE', rate: rateStr, signal, deltaKcal: 0, goal: unchanged };
  return {
    status: 'CHANGE',
    rate: rateStr,
    signal,
    deltaKcal: delta,
    goal: redistributeMacros(newKcal, input.current, input.weightKg),
  };
}
