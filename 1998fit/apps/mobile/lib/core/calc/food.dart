import 'package:decimal/decimal.dart';
import 'package:rational/rational.dart';
import 'num.dart';

/// Section 11.3 — port of packages/core/src/calc/food.ts.

class Macros<T> {
  final T kcal, proteinG, carbsG, fatG;
  const Macros(this.kcal, this.proteinG, this.carbsG, this.fatG);
}

typedef Per100g = Macros<Object>;

Macros<Rational> itemMacros(Per100g per100, Object grams) {
  final g = r(grams);
  if (g < r(0)) throw RangeError('grams must be >= 0');
  Rational f(Object v) => r(v) * g / r(100);
  return Macros(f(per100.kcal), f(per100.proteinG), f(per100.carbsG), f(per100.fatG));
}

Macros<Decimal> itemMacrosStored(Per100g per100, Object grams) {
  final m = itemMacros(per100, grams);
  return Macros(toStored(m.kcal), toStored(m.proteinG), toStored(m.carbsG), toStored(m.fatG));
}

Rational portionToGrams(Object portionGrams, Object qty) {
  if (r(qty) <= r(0)) throw RangeError('portion quantity must be > 0');
  return r(portionGrams) * r(qty);
}

Rational sumStored(Iterable<Object> values) => values.map(r).fold(r(0), (a, b) => a + b);

class RecipeIngredient {
  final Object grams;
  final Per100g per100g;
  const RecipeIngredient(this.grams, this.per100g);
}

Macros<Decimal> recipePer100g(List<RecipeIngredient> ingredients, Object cookedYieldGrams) {
  final y = r(cookedYieldGrams);
  if (y <= r(0)) throw RangeError('cookedYieldGrams must be > 0');
  Decimal f(Object Function(Per100g) pick) =>
      toStored(ingredients.map((i) => r(pick(i.per100g)) * r(i.grams) / r(100)).fold(r(0), (a, b) => a + b) / y * r(100));
  return Macros(f((p) => p.kcal), f((p) => p.proteinG), f((p) => p.carbsG), f((p) => p.fatG));
}
