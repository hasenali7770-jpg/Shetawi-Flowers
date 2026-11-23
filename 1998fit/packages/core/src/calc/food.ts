import { dec, toDisplay, toStored, type Dec, type DecInput } from './decimal';

export interface Per100g {
  kcal: DecInput;
  protein_g: DecInput;
  carbs_g: DecInput;
  fat_g: DecInput;
}
export interface Macros<T = Dec> {
  kcal: T;
  protein_g: T;
  carbs_g: T;
  fat_g: T;
}
const KEYS = ['kcal', 'protein_g', 'carbs_g', 'fat_g'] as const;

/** Full-precision item values: per100 × grams / 100. */
export function itemMacros(per100: Per100g, grams: DecInput): Macros {
  const g = dec(grams);
  if (g.isNeg()) throw new RangeError('grams must be >= 0');
  const out = {} as Macros;
  for (const k of KEYS) out[k] = dec(per100[k]).times(g).div(100);
  return out;
}

/** Snapshot stored on MealLogItem: 2 dp. */
export function itemMacrosStored(per100: Per100g, grams: DecInput): Macros {
  const m = itemMacros(per100, grams);
  return { kcal: toStored(m.kcal), protein_g: toStored(m.protein_g), carbs_g: toStored(m.carbs_g), fat_g: toStored(m.fat_g) };
}

export function portionToGrams(portionGrams: DecInput, qty: DecInput): Dec {
  const q = dec(qty);
  if (q.lte(0)) throw new RangeError('portion quantity must be > 0');
  return dec(portionGrams).times(q);
}

/** Sum stored values; caller rounds once for display. */
export function sumStored(values: DecInput[]): Dec {
  return values.reduce<Dec>((a, v) => a.plus(dec(v)), dec(0));
}

export function dayTotals(items: Macros<DecInput>[]): { stored: Macros; display: Macros<number> } {
  const stored = {} as Macros;
  const display = {} as Macros<number>;
  for (const k of KEYS) {
    stored[k] = sumStored(items.map((i) => i[k]));
    display[k] = toDisplay(stored[k]);
  }
  return { stored, display };
}

export interface RecipeIngredientInput {
  grams: DecInput;
  per100g: Per100g;
}

/** recipePer100 = Σ(ingredient.per100 × grams / 100) / cookedYieldGrams × 100, stored at 2 dp. */
export function recipePer100g(ingredients: RecipeIngredientInput[], cookedYieldGrams: DecInput): Macros {
  const y = dec(cookedYieldGrams);
  if (y.lte(0)) throw new RangeError('cookedYieldGrams must be > 0');
  const out = {} as Macros;
  for (const k of KEYS) {
    const total = ingredients.reduce<Dec>((a, i) => a.plus(dec(i.per100g[k]).times(i.grams).div(100)), dec(0));
    out[k] = toStored(total.div(y).times(100));
  }
  return out;
}
