import 'dart:convert';
import 'dart:io';

import 'package:fit1998/core/core.dart';
import 'package:flutter_test/flutter_test.dart';

/// Loads the SAME vectors as packages/core (TypeScript). Both suites must pass.
dynamic load(String f) => jsonDecode(File('../../packages/core/test-vectors/$f').readAsStringSync());

Per100g per100(Map m) => Macros<Object>(m['kcal'], m['protein_g'], m['carbs_g'], m['fat_g']);
T en<T extends Enum>(List<T> values, String name) => values.firstWhere((e) => e.name == name);

void main() {
  group('11.1 calorie target', () {
    final v = load('calorie-target.json');
    for (final c in v['cases']) {
      test(c['name'], () {
        final i = c['input'];
        final res = calculateCalorieTarget(CalorieInput(
          sex: en(Sex.values, i['sex']),
          ageYears: i['ageYears'],
          weightKg: i['weightKg'],
          heightCm: i['heightCm'],
          activity: en(ActivityLevel.values, i['activity']),
          goal: en(Goal.values, i['goal']),
        ));
        final e = c['expected'];
        expect(plain(res.bmr), e['bmr']);
        expect(plain(res.tdee), e['tdee']);
        expect([res.targetKcal, res.proteinG, res.carbsG, res.fatG, res.clamped, res.requiresSpecialist],
            [e['targetKcal'], e['proteinG'], e['carbsG'], e['fatG'], e['clamped'], e['requiresSpecialist']]);
      });
    }
    for (final c in v['invalid']) {
      test('rejects ${c['name']}', () {
        final i = c['input'];
        try {
          calculateCalorieTarget(CalorieInput(
            sex: en(Sex.values, i['sex']),
            ageYears: i['ageYears'],
            weightKg: i['weightKg'],
            heightCm: i['heightCm'],
            activity: en(ActivityLevel.values, i['activity']),
            goal: en(Goal.values, i['goal']),
          ));
          fail('should throw');
        } on CalcValidationError catch (err) {
          expect(err.fields, contains(c['errorField']));
        }
      });
    }
  });

  group('11.2 adaptive', () {
    for (final c in load('adaptive-nutrition.json')['cases']) {
      test(c['name'], () {
        final i = c['input'];
        final cur = i['current'];
        final res = adaptiveAdjust(AdaptiveInput(
          goal: en(Goal.values, i['goal']),
          sex: en(Sex.values, i['sex']),
          weightKg: i['weightKg'],
          current: MacroGoal(cur['kcal'], cur['proteinG'], cur['carbsG'], cur['fatG']),
          weighInsPrev: List<Object>.from(i['weighInsPrev']),
          weighInsThis: List<Object>.from(i['weighInsThis']),
          nutritionDaysLogged: i['nutritionDaysLogged'],
          previousSignal: i['previousSignal'],
          lastChangeDate: i['lastChangeDate'],
          today: i['today'],
        ));
        final e = c['expected'];
        final g = e['goal'];
        expect(res.status, e['status']);
        expect(res.rate, e['rate']);
        expect(res.signal, e['signal']);
        expect(res.deltaKcal, e['deltaKcal']);
        expect(res.goal, MacroGoal(g['kcal'], g['proteinG'], g['carbsG'], g['fatG']));
      });
    }
  });

  group('11.3 food', () {
    final v = load('food-arithmetic.json');
    for (final c in v['items']) {
      test(c['name'], () {
        final s = itemMacrosStored(per100(c['per100g']), c['grams']);
        final e = c['expected'];
        expect([s.kcal, s.proteinG, s.carbsG, s.fatG].map((d) => d.toStringAsFixed(2)).toList(),
            [e['stored']['kcal'], e['stored']['protein_g'], e['stored']['carbs_g'], e['stored']['fat_g']]);
        expect(toDisplay(s.kcal), e['display']['kcal']);
        expect(toDisplay(s.proteinG), e['display']['protein_g']);
      });
    }
    for (final c in v['dayTotals']) {
      test(c['name'], () {
        final total = sumStored(List<Object>.from(c['storedKcal']));
        expect(fixed(total, 2), c['expected']['total']);
        expect(toDisplay(total), c['expected']['display']);
      });
    }
    for (final c in v['recipes']) {
      test(c['name'], () {
        final res = recipePer100g(
            [for (final i in c['ingredients']) RecipeIngredient(i['grams'], per100(i['per100g']))], c['cookedYieldGrams']);
        expect(res.kcal.toStringAsFixed(2), c['expected']['per100g']['kcal']);
        expect(res.proteinG.toStringAsFixed(2), c['expected']['per100g']['protein_g']);
        expect(toDisplay(res.kcal), c['expected']['displayKcal']);
      });
    }
    for (final c in v['portions']) {
      test(c['name'], () {
        final g = portionToGrams(c['portionGrams'], c['portionQty']);
        expect(fixed(g, 2), c['expected']['grams']);
        final s = itemMacrosStored(per100(c['per100g']), g);
        final e = c['expected']['stored'];
        expect([s.kcal, s.proteinG, s.carbsG, s.fatG].map((d) => d.toStringAsFixed(2)).toList(),
            [e['kcal'], e['protein_g'], e['carbs_g'], e['fat_g']]);
        expect(toDisplay(s.kcal), c['expected']['displayKcal']);
      });
    }
    for (final c in v['rounding']) {
      test('round ${c['value']} to ${c['dp']} dp', () {
        expect(roundHalfAway(c['value'] as String, c['dp']).toStringAsFixed(c['dp']), c['expected']);
      });
    }
  });

  group('11.4 strength', () {
    final v = load('strength.json');
    for (final c in v['e1rm']) {
      test('e1rm ${c['weightKg']}x${c['reps']}', () {
        expect(e1rm(c['weightKg'], c['reps'])?.toStringAsFixed(2), c['expected']);
      });
    }
    for (final c in v['tonnage']) {
      test(c['name'], () {
        final sets = [
          for (final s in c['sets']) TonnageSet(s['weightKg'], s['reps'], warmup: s['warmup'], completed: s['completed'])
        ];
        expect(plain(tonnage(sets)), c['expectedKg']);
      });
    }
    for (final c in v['weightRounding']) {
      test('round ${c['kg']} step ${c['step']}', () => expect(plain(roundToStep(c['kg'], c['step'])), c['expected']));
    }
    for (final c in v['dumbbellRounding']) {
      test('dumbbell ${c['kg']}',
          () => expect(plain(roundToAvailable(c['kg'], List<Object>.from(c['available']))), c['expected']));
    }
    for (final c in v['deloadSets']) {
      test('deload ${c['sets']}', () => expect(deloadSets(c['sets']), c['expected']));
    }
    for (final c in v['sessionDuration']) {
      test(c['name'], () {
        final items = [for (final i in c['items']) DurationItem(i['sets'], i['restSec'])];
        expect(sessionDurationSeconds(items), c['expectedSeconds']);
        expect(sessionDurationMinutes(items), c['expectedMinutes']);
      });
    }
  });

  group('11.5 timers', () {
    final v = load('timers.json');
    for (final c in v['session']) {
      test(c['name'],
          () => expect(sessionElapsedMs(c['startedAt'], c['pausedMs'], c['now'], c['pausedAt']), c['expectedElapsedMs']));
    }
    for (final c in v['rest']) {
      test(c['name'], () {
        var t = startRest(c['completedAt'], c['restSec']);
        for (final a in c['adjustments']) {
          t = adjustRest(t, a, c['now']);
        }
        final e = c['expected'];
        expect(t.endsAt, e['endsAt']);
        expect(t.notifyAt, e['notifyAt']);
        expect(restRemainingMs(t, c['now']), e['remainingMs']);
        expect(restFinished(t, c['now']), e['finished']);
      });
    }
  });

  group('parsers', () {
    final v = load('parsers.json');
    for (final c in v['reps']) {
      test('reps "${c['input']}"', () {
        final p = parseRepString(c['input']);
        final e = c['expected'];
        if (e == null) {
          expect(p, isNull);
        } else {
          expect([p!.repsMin, p.repsMax, p.timeSecMin, p.timeSecMax, p.perSide],
              [e['repsMin'], e['repsMax'], e['timeSecMin'], e['timeSecMax'], e['perSide']]);
        }
      });
    }
    for (final c in v['youtube']) {
      test('youtube ${c['input']}', () {
        final p = parseYoutubeUrl(c['input']);
        final e = c['expected'];
        expect(p == null ? null : {'id': p.id, 'startSec': p.startSec}, e);
      });
    }
    for (final c in v['iraqPhone']) {
      test('phone "${c['input']}"', () => expect(normalizeIraqiPhone(c['input']), c['expected']));
    }
    for (final c in v['arabicNormalize']) {
      test('normalize "${c['input']}"', () => expect(normalizeSearch(c['input']), c['expected']));
    }
  });
}
