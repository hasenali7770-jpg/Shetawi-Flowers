import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  adaptiveAdjust, adjustRest, calculateCalorieTarget, CalcValidationError, dayTotals, deloadSets, e1rm,
  itemMacrosStored, normalizeIraqiPhone, normalizeSearch, parseRepString, parseYoutubeUrl, portionToGrams,
  recipePer100g, restFinished, restRemainingMs, roundHalfAway, roundToAvailable, roundToStep,
  sessionDurationMinutes, sessionDurationSeconds, sessionElapsedMs, startRest, storedString, tonnage, toDisplay,
  type AdaptiveInput, type CalorieInput, type RestAdjustment,
} from '../src';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const load = (f: string): any => JSON.parse(readFileSync(join(__dirname, '..', 'test-vectors', f), 'utf8'));

describe('11.1 calorie target', () => {
  const v = load('calorie-target.json');
  for (const c of v.cases) {
    it(c.name, () => {
      const r = calculateCalorieTarget(c.input as CalorieInput);
      expect(r.bmr.toString()).toBe(c.expected.bmr);
      expect(r.tdee.toString()).toBe(c.expected.tdee);
      expect({ t: r.targetKcal, p: r.proteinG, c: r.carbsG, f: r.fatG, cl: r.clamped, rs: r.requiresSpecialist }).toEqual({
        t: c.expected.targetKcal, p: c.expected.proteinG, c: c.expected.carbsG, f: c.expected.fatG,
        cl: c.expected.clamped, rs: c.expected.requiresSpecialist,
      });
    });
  }
  for (const c of v.invalid) {
    it(`rejects ${c.name}`, () => {
      try {
        calculateCalorieTarget(c.input as CalorieInput);
        expect.fail('should throw');
      } catch (e) {
        expect(e).toBeInstanceOf(CalcValidationError);
        expect((e as CalcValidationError).errors.map((x) => x.field)).toContain(c.errorField);
      }
    });
  }
});

describe('11.2 adaptive adjustment', () => {
  for (const c of load('adaptive-nutrition.json').cases) {
    it(c.name, () => {
      const r = adaptiveAdjust(c.input as AdaptiveInput);
      expect(r).toEqual(c.expected);
    });
  }
});

describe('11.3 food arithmetic', () => {
  const v = load('food-arithmetic.json');
  for (const c of v.items) {
    it(c.name, () => {
      const s = itemMacrosStored(c.per100g, c.grams);
      expect({ kcal: s.kcal.toFixed(2), protein_g: s.protein_g.toFixed(2), carbs_g: s.carbs_g.toFixed(2), fat_g: s.fat_g.toFixed(2) }).toEqual(c.expected.stored);
      expect(toDisplay(s.kcal)).toBe(c.expected.display.kcal);
      expect(toDisplay(s.protein_g)).toBe(c.expected.display.protein_g);
    });
  }
  for (const c of v.dayTotals) {
    it(c.name, () => {
      const items = c.storedKcal.map((k: string) => ({ kcal: k, protein_g: 0, carbs_g: 0, fat_g: 0 }));
      const t = dayTotals(items);
      expect(t.stored.kcal.toFixed(2)).toBe(c.expected.total);
      expect(t.display.kcal).toBe(c.expected.display);
    });
  }
  for (const c of v.recipes) {
    it(c.name, () => {
      const r = recipePer100g(c.ingredients, c.cookedYieldGrams);
      expect(r.kcal.toFixed(2)).toBe(c.expected.per100g.kcal);
      expect(r.protein_g.toFixed(2)).toBe(c.expected.per100g.protein_g);
      expect(toDisplay(r.kcal)).toBe(c.expected.displayKcal);
    });
  }
  for (const c of v.portions) {
    it(c.name, () => {
      const g = portionToGrams(c.portionGrams, c.portionQty);
      expect(g.toFixed(2)).toBe(c.expected.grams);
      const s = itemMacrosStored(c.per100g, g);
      expect(s.kcal.toFixed(2)).toBe(c.expected.stored.kcal);
      expect(s.protein_g.toFixed(2)).toBe(c.expected.stored.protein_g);
      expect(s.carbs_g.toFixed(2)).toBe(c.expected.stored.carbs_g);
      expect(s.fat_g.toFixed(2)).toBe(c.expected.stored.fat_g);
      expect(toDisplay(s.kcal)).toBe(c.expected.displayKcal);
    });
  }
  for (const c of v.rounding) {
    it(`round ${c.value} to ${c.dp} dp`, () => expect(roundHalfAway(c.value, c.dp).toFixed(c.dp)).toBe(c.expected));
  }
  it('stored string helper', () => expect(storedString('1.005')).toBe('1.01'));
});

describe('11.4 strength', () => {
  const v = load('strength.json');
  for (const c of v.e1rm)
    it(`e1rm ${c.weightKg}x${c.reps}`, () => expect(e1rm(c.weightKg, c.reps)?.toFixed(2) ?? null).toBe(c.expected));
  for (const c of v.tonnage) it(c.name, () => expect(tonnage(c.sets).toString()).toBe(c.expectedKg));
  for (const c of v.weightRounding)
    it(`round ${c.kg} step ${c.step}`, () => expect(roundToStep(c.kg, c.step).toString()).toBe(c.expected));
  for (const c of v.dumbbellRounding)
    it(`dumbbell ${c.kg}`, () => expect(roundToAvailable(c.kg, c.available).toString()).toBe(c.expected));
  for (const c of v.deloadSets) it(`deload ${c.sets}`, () => expect(deloadSets(c.sets)).toBe(c.expected));
  for (const c of v.sessionDuration)
    it(c.name, () => {
      expect(sessionDurationSeconds(c.items)).toBe(c.expectedSeconds);
      expect(sessionDurationMinutes(c.items)).toBe(c.expectedMinutes);
    });
});

describe('11.5 timers', () => {
  const v = load('timers.json');
  for (const c of v.session)
    it(c.name, () => expect(sessionElapsedMs(c.startedAt, c.pausedMs, c.now, c.pausedAt)).toBe(c.expectedElapsedMs));
  for (const c of v.rest)
    it(c.name, () => {
      let t = startRest(c.completedAt, c.restSec);
      for (const a of c.adjustments as RestAdjustment[]) t = adjustRest(t, a, c.now);
      expect(t.endsAt).toBe(c.expected.endsAt);
      expect(t.notifyAt).toBe(c.expected.notifyAt);
      expect(restRemainingMs(t, c.now)).toBe(c.expected.remainingMs);
      expect(restFinished(t, c.now)).toBe(c.expected.finished);
    });
});

describe('parsers', () => {
  const v = load('parsers.json');
  for (const c of v.reps) it(`reps "${c.input}"`, () => expect(parseRepString(c.input)).toEqual(c.expected));
  for (const c of v.youtube) it(`youtube ${c.input}`, () => expect(parseYoutubeUrl(c.input)).toEqual(c.expected));
  for (const c of v.iraqPhone) it(`phone "${c.input}"`, () => expect(normalizeIraqiPhone(c.input)).toBe(c.expected));
  for (const c of v.arabicNormalize) it(`normalize "${c.input}"`, () => expect(normalizeSearch(c.input)).toBe(c.expected));
});
