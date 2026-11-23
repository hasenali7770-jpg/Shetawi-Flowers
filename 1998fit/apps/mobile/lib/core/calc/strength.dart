import 'package:decimal/decimal.dart';
import 'package:rational/rational.dart';
import 'num.dart';

/// Section 11.4 — port of packages/core/src/calc/strength.ts.

Decimal? e1rm(Object weightKg, int reps) {
  if (reps < 1 || reps > 12) return null;
  final w = r(weightKg);
  if (reps == 1) return toStored(w);
  return toStored(w * (r(1) + r(reps) / r(30)));
}

class TonnageSet {
  final Object weightKg;
  final int reps;
  final bool warmup, completed;
  const TonnageSet(this.weightKg, this.reps, {this.warmup = false, required this.completed});
}

Rational tonnage(List<TonnageSet> sets) =>
    sets.where((s) => s.completed && !s.warmup).fold(r(0), (a, s) => a + r(s.weightKg) * r(s.reps));

Rational roundToStep(Object kg, Object step) {
  final s = r(step);
  if (s <= r(0)) throw RangeError('step must be > 0');
  return r(roundHalfAway(r(kg) / s, 0)) * s;
}

Rational roundToAvailable(Object kg, List<Object> available) {
  if (available.isEmpty) throw RangeError('no dumbbells available');
  final t = r(kg);
  final sorted = available.map(r).toList()..sort();
  var best = sorted.first;
  for (final a in sorted) {
    final d = (a - t).abs(), bd = (best - t).abs();
    if (d < bd || (d == bd && a > best)) best = a;
  }
  return best;
}

int deloadSets(int sets) {
  final s = (sets / 2).ceil();
  return s < 1 ? 1 : s;
}

class DurationItem {
  final int sets, restSec;
  const DurationItem(this.sets, this.restSec);
}

int sessionDurationSeconds(List<DurationItem> items) =>
    items.fold(0, (a, i) => a + i.sets * 40 + (i.sets > 1 ? (i.sets - 1) * i.restSec : 0) + 60);

int sessionDurationMinutes(List<DurationItem> items) =>
    toDisplay(r(sessionDurationSeconds(items)) / r(60) / r(5)) * 5;
