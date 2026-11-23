import 'package:rational/rational.dart';
import 'calorie.dart';
import 'num.dart';

/// Section 11.2 — port of packages/core/src/calc/adaptive.ts.

class MacroGoal {
  final int kcal, proteinG, carbsG, fatG;
  const MacroGoal(this.kcal, this.proteinG, this.carbsG, this.fatG);
  @override
  bool operator ==(Object other) =>
      other is MacroGoal && other.kcal == kcal && other.proteinG == proteinG && other.carbsG == carbsG && other.fatG == fatG;
  @override
  int get hashCode => Object.hash(kcal, proteinG, carbsG, fatG);
  @override
  String toString() => 'MacroGoal($kcal, P$proteinG, C$carbsG, F$fatG)';
}

class AdaptiveInput {
  final Goal goal;
  final Sex sex;
  final Object weightKg;
  final MacroGoal current;
  final List<Object> weighInsPrev, weighInsThis;
  final int nutritionDaysLogged;
  final String previousSignal;
  final String? lastChangeDate;
  final String today;
  const AdaptiveInput({
    required this.goal,
    required this.sex,
    required this.weightKg,
    required this.current,
    required this.weighInsPrev,
    required this.weighInsThis,
    required this.nutritionDaysLogged,
    required this.previousSignal,
    required this.lastChangeDate,
    required this.today,
  });
}

class AdaptiveResult {
  final String status; // CHANGE | NO_CHANGE | INSUFFICIENT_DATA
  final String? rate;
  final String signal;
  final int deltaKcal;
  final MacroGoal goal;
  const AdaptiveResult(this.status, this.rate, this.signal, this.deltaKcal, this.goal);
}

Rational _avg(List<Object> xs) => xs.map(r).reduce((a, b) => a + b) / r(xs.length);

String _classify(Goal g, Rational rate) {
  switch (g) {
    case Goal.FAT_LOSS:
      if (rate > r('-0.25')) return 'SLOW';
      if (rate < r('-1.25')) return 'FAST';
      return 'ON_TRACK';
    case Goal.MUSCLE_GAIN:
      if (rate < r('0.10')) return 'SLOW';
      if (rate > r('0.75')) return 'FAST';
      return 'ON_TRACK';
    default:
      if (rate > r('0.5')) return 'OFF_HIGH';
      if (rate < r('-0.5')) return 'OFF_LOW';
      return 'ON_TRACK';
  }
}

int _delta(Goal g, String signal, String prev) {
  final twice = signal == prev;
  switch (g) {
    case Goal.FAT_LOSS:
      if (signal == 'SLOW' && twice) return -150;
      if (signal == 'FAST') return 150;
      return 0;
    case Goal.MUSCLE_GAIN:
      if (signal == 'SLOW' && twice) return 150;
      if (signal == 'FAST') return -150;
      return 0;
    default:
      if (signal == 'OFF_HIGH' && twice) return -100;
      if (signal == 'OFF_LOW' && twice) return 100;
      return 0;
  }
}

MacroGoal redistributeMacros(int kcal, MacroGoal current, Object weightKg) {
  final p = current.proteinG;
  final carbsRaw = (r(kcal) - r(p * 4) - r(current.fatG * 9)) / r(4);
  if (carbsRaw >= r(0)) return MacroGoal(kcal, p, carbsFor(kcal, p, current.fatG), current.fatG);
  final minFat = toDisplay(r(weightKg) * r('0.6'));
  final fatFromKcal = toDisplay((r(kcal) - r(p * 4)) / r(9));
  return MacroGoal(kcal, p, 0, fatFromKcal > minFat ? fatFromKcal : minFat);
}

AdaptiveResult adaptiveAdjust(AdaptiveInput i) {
  final cur = i.current;
  if (i.weighInsPrev.length < 4 || i.weighInsThis.length < 4 || i.nutritionDaysLogged < 5) {
    return AdaptiveResult('INSUFFICIENT_DATA', null, 'NONE', 0, cur);
  }
  final prevAvg = _avg(i.weighInsPrev);
  final rate = (_avg(i.weighInsThis) - prevAvg) / prevAvg * r(100);
  final rateStr = fixed(rate, 3);
  final signal = _classify(i.goal, rate);
  var delta = _delta(i.goal, signal, i.previousSignal);
  final tooSoon = i.lastChangeDate != null &&
      DateTime.parse('${i.today}T00:00:00Z').difference(DateTime.parse('${i.lastChangeDate}T00:00:00Z')).inDays < 14;
  if (delta == 0 || tooSoon) return AdaptiveResult('NO_CHANGE', rateStr, signal, 0, cur);
  final floor = calorieFloor[i.sex]!;
  var kcal = cur.kcal + delta;
  if (kcal < floor) kcal = cur.kcal < floor ? cur.kcal : floor;
  delta = kcal - cur.kcal;
  if (delta == 0) return AdaptiveResult('NO_CHANGE', rateStr, signal, 0, cur);
  return AdaptiveResult('CHANGE', rateStr, signal, delta, redistributeMacros(kcal, cur, i.weightKg));
}
