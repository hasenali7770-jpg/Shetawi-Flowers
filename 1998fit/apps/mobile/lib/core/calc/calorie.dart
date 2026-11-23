// Enum names mirror the API / Prisma enum values exactly.
// ignore_for_file: constant_identifier_names
import 'package:rational/rational.dart';
import 'num.dart';

/// Section 11.1 — Mifflin-St Jeor. Port of packages/core/src/calc/calorie.ts.

enum Sex { MALE, FEMALE }

enum ActivityLevel { DAYS_3, DAYS_4_5, DAYS_6 }

enum Goal { FAT_LOSS, MAINTAIN, MUSCLE_GAIN, GENERAL_FITNESS }

const activityFactor = {ActivityLevel.DAYS_3: '1.375', ActivityLevel.DAYS_4_5: '1.55', ActivityLevel.DAYS_6: '1.725'};
const calorieFloor = {Sex.MALE: 1500, Sex.FEMALE: 1200};

class CalorieInput {
  final Sex sex;
  final int ageYears;
  final Object weightKg;
  final Object heightCm;
  final ActivityLevel activity;
  final Goal goal;
  const CalorieInput({
    required this.sex,
    required this.ageYears,
    required this.weightKg,
    required this.heightCm,
    required this.activity,
    required this.goal,
  });
}

class CalorieResult {
  final Rational bmr, tdee, rawTarget;
  final int targetKcal, proteinG, carbsG, fatG;
  final bool clamped;
  bool get requiresSpecialist => clamped;
  const CalorieResult(this.bmr, this.tdee, this.rawTarget, this.targetKcal, this.proteinG, this.carbsG, this.fatG, this.clamped);
}

class CalcValidationError implements Exception {
  final List<String> fields;
  const CalcValidationError(this.fields);
  @override
  String toString() => 'CalcValidationError(${fields.join(', ')})';
}

List<String> validateCalorieInput(CalorieInput i) {
  final errors = <String>[];
  bool inRange(Object v, int min, int max) {
    try {
      final x = r(v);
      return x >= r(min) && x <= r(max);
    } catch (_) {
      return false;
    }
  }

  if (!inRange(i.ageYears, 18, 80)) errors.add('ageYears');
  if (!inRange(i.weightKg, 35, 250)) errors.add('weightKg');
  if (!inRange(i.heightCm, 130, 220)) errors.add('heightCm');
  return errors;
}

int carbsFor(int targetKcal, int proteinG, int fatG) {
  final c = toDisplay((r(targetKcal) - r(proteinG * 4) - r(fatG * 9)) / r(4));
  return c < 0 ? 0 : c;
}

CalorieResult calculateCalorieTarget(CalorieInput i) {
  final errors = validateCalorieInput(i);
  if (errors.isNotEmpty) throw CalcValidationError(errors);
  final w = r(i.weightKg);
  final bmr = w * r(10) + r(i.heightCm) * r('6.25') - r(5 * i.ageYears) + r(i.sex == Sex.MALE ? 5 : -161);
  final tdee = bmr * r(activityFactor[i.activity]!);
  final raw = switch (i.goal) {
    Goal.FAT_LOSS => tdee - r(400),
    Goal.MUSCLE_GAIN => tdee + r(250),
    _ => tdee,
  };
  final floor = r(calorieFloor[i.sex]!);
  final clamped = raw < floor;
  final unrounded = clamped ? floor : raw;
  final target = toDisplay(unrounded / r(10)) * 10;
  final protein = toDisplay(w * r(i.goal == Goal.FAT_LOSS ? '2.0' : '1.8'));
  final fat = toDisplay(w * r('0.8'));
  return CalorieResult(bmr, tdee, raw, target, protein, carbsFor(target, protein, fat), fat, clamped);
}
