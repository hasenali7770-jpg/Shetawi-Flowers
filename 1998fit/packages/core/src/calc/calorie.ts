import { D, dec, roundHalfAway, type Dec, type DecInput } from './decimal';

export type Sex = 'MALE' | 'FEMALE';
export type ActivityLevel = 'DAYS_3' | 'DAYS_4_5' | 'DAYS_6';
export type Goal = 'FAT_LOSS' | 'MAINTAIN' | 'MUSCLE_GAIN' | 'GENERAL_FITNESS';

export const ACTIVITY_FACTOR: Record<ActivityLevel, string> = { DAYS_3: '1.375', DAYS_4_5: '1.55', DAYS_6: '1.725' };
export const CALORIE_FLOOR: Record<Sex, number> = { MALE: 1500, FEMALE: 1200 };
export const CALC_LIMITS = { ageMin: 18, ageMax: 80, weightMin: 35, weightMax: 250, heightMin: 130, heightMax: 220 } as const;

export interface CalorieInput {
  sex: Sex;
  ageYears: number;
  weightKg: DecInput;
  heightCm: DecInput;
  activity: ActivityLevel;
  goal: Goal;
}

export interface CalorieResult {
  formula: 'MIFFLIN_ST_JEOR';
  bmr: Dec;
  tdee: Dec;
  rawTarget: Dec;
  targetKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  clamped: boolean;
  requiresSpecialist: boolean;
}

export type CalcFieldError = { field: keyof CalorieInput; code: 'OUT_OF_RANGE' | 'INVALID' };

export class CalcValidationError extends Error {
  constructor(public readonly errors: CalcFieldError[]) {
    super(`Invalid calculator input: ${errors.map((e) => e.field).join(', ')}`);
  }
}

export function validateCalorieInput(input: CalorieInput): CalcFieldError[] {
  const errors: CalcFieldError[] = [];
  const inRange = (v: DecInput, min: number, max: number) => {
    try {
      const d = dec(v);
      return d.isFinite() && d.gte(min) && d.lte(max);
    } catch {
      return false;
    }
  };
  if (!Number.isInteger(input.ageYears) || !inRange(input.ageYears, CALC_LIMITS.ageMin, CALC_LIMITS.ageMax))
    errors.push({ field: 'ageYears', code: 'OUT_OF_RANGE' });
  if (!inRange(input.weightKg, CALC_LIMITS.weightMin, CALC_LIMITS.weightMax))
    errors.push({ field: 'weightKg', code: 'OUT_OF_RANGE' });
  if (!inRange(input.heightCm, CALC_LIMITS.heightMin, CALC_LIMITS.heightMax))
    errors.push({ field: 'heightCm', code: 'OUT_OF_RANGE' });
  if (input.sex !== 'MALE' && input.sex !== 'FEMALE') errors.push({ field: 'sex', code: 'INVALID' });
  if (!(input.activity in ACTIVITY_FACTOR)) errors.push({ field: 'activity', code: 'INVALID' });
  if (!['FAT_LOSS', 'MAINTAIN', 'MUSCLE_GAIN', 'GENERAL_FITNESS'].includes(input.goal))
    errors.push({ field: 'goal', code: 'INVALID' });
  return errors;
}

/** carbs = max(0, round((target - P*4 - F*9) / 4)) */
export function carbsFor(targetKcal: number, proteinG: number, fatG: number): number {
  const c = roundHalfAway(dec(targetKcal).minus(proteinG * 4).minus(fatG * 9).div(4), 0).toNumber();
  return Math.max(0, c);
}

/** Section 11.1. Throws CalcValidationError on out-of-range input. */
export function calculateCalorieTarget(input: CalorieInput): CalorieResult {
  const errors = validateCalorieInput(input);
  if (errors.length) throw new CalcValidationError(errors);
  const w = dec(input.weightKg);
  const bmr = w
    .times(10)
    .plus(dec(input.heightCm).times('6.25'))
    .minus(5 * input.ageYears)
    .plus(input.sex === 'MALE' ? 5 : -161);
  const tdee = bmr.times(ACTIVITY_FACTOR[input.activity]);
  const rawTarget =
    input.goal === 'FAT_LOSS' ? tdee.minus(400) : input.goal === 'MUSCLE_GAIN' ? tdee.plus(250) : tdee;
  const floor = CALORIE_FLOOR[input.sex];
  const clamped = rawTarget.lt(floor);
  const unrounded = D.max(rawTarget, floor);
  const targetKcal = roundHalfAway(unrounded.div(10), 0).times(10).toNumber();
  const proteinG = roundHalfAway(w.times(input.goal === 'FAT_LOSS' ? '2.0' : '1.8'), 0).toNumber();
  const fatG = roundHalfAway(w.times('0.8'), 0).toNumber();
  const carbsG = carbsFor(targetKcal, proteinG, fatG);
  return {
    formula: 'MIFFLIN_ST_JEOR',
    bmr,
    tdee,
    rawTarget,
    targetKcal,
    proteinG,
    carbsG,
    fatG,
    clamped,
    requiresSpecialist: clamped,
  };
}
