import 'dart:convert';
import 'dart:io';

import 'package:fit1998/app/app.dart';
import 'package:fit1998/app/locale_controller.dart';
import 'package:fit1998/l10n/gen/app_localizations.dart';
import 'package:fit1998/theme/app_theme.dart';
import 'package:fit1998/theme/tokens.g.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Widget app({Locale? locale}) => ProviderScope(
      overrides: [localeProvider.overrideWith(() => LocaleController(locale))],
      child: const FitApp(),
    );

TextDirection dirOf(WidgetTester t) => Directionality.of(t.element(find.byType(Scaffold).first));

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('language picker (9.1)', () {
    testWidgets('first launch shows the picker in Arabic RTL', (t) async {
      await t.pumpWidget(app());
      await t.pumpAndSettle();
      expect(find.text('اختر لغتك'), findsOneWidget);
      expect(dirOf(t), TextDirection.rtl);
    });

    testWidgets('choosing English mirrors to LTR and persists', (t) async {
      await t.pumpWidget(app());
      await t.pumpAndSettle();
      await t.tap(find.byKey(const ValueKey('lang-en')));
      await t.pumpAndSettle();
      expect(find.text('Home'), findsWidgets);
      expect(dirOf(t), TextDirection.ltr);
      expect((await SharedPreferences.getInstance()).getString('locale'), 'en');
    });

    testWidgets('choosing Kurdish keeps RTL and shows Kurdish strings', (t) async {
      await t.pumpWidget(app());
      await t.pumpAndSettle();
      await t.tap(find.byKey(const ValueKey('lang-ckb')));
      await t.pumpAndSettle();
      expect(find.text('سەرەکی'), findsWidgets);
      expect(dirOf(t), TextDirection.rtl);
      // Framework widgets get (Arabic) Material localizations instead of crashing.
      expect(MaterialLocalizations.of(t.element(find.byType(Scaffold).first)), isNotNull);
    });
  });

  group('home shell', () {
    testWidgets('bottom navigation has the 5 approved items with labels', (t) async {
      await t.pumpWidget(app(locale: const Locale('ar')));
      await t.pumpAndSettle();
      for (final label in ['الرئيسية', 'التمارين', 'التغذية', 'التقدّم', 'مسح QR']) {
        expect(find.descendant(of: find.byType(NavigationBar), matching: find.text(label)), findsOneWidget);
      }
      await t.tap(find.text('التغذية'));
      await t.pumpAndSettle();
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('التغذية')), findsOneWidget);
    });

    for (final code in ['ar', 'en', 'ckb']) {
      testWidgets('no overflow at 130% text scale ($code)', (t) async {
        t.platformDispatcher.textScaleFactorTestValue = 1.3;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        await t.pumpWidget(app(locale: Locale(code)));
        await t.pumpAndSettle();
        expect(t.takeException(), isNull);
      });
    }
  });

  group('localization catalog (section 10)', () {
    test('every ar key exists in en; ckb missing keys fall back to ar', () async {
      final ar = jsonDecode(File('lib/l10n/app_ar.arb').readAsStringSync()) as Map<String, dynamic>;
      final en = jsonDecode(File('lib/l10n/app_en.arb').readAsStringSync()) as Map<String, dynamic>;
      for (final k in ar.keys.where((k) => !k.startsWith('@'))) {
        expect(en.containsKey(k), isTrue, reason: 'en missing $k');
      }
      final ckb = await AppLocalizations.delegate.load(const Locale('ckb'));
      final arL = await AppLocalizations.delegate.load(const Locale('ar'));
      expect(ckb.appName, arL.appName);
      expect(ckb.authOtpResendIn(0), 'ئێستا دەتوانیت دووبارە بینێریت');
    });

    test('Arabic plural categories', () async {
      final ar = await AppLocalizations.delegate.load(const Locale('ar'));
      expect(ar.authOtpResendIn(0), 'يمكنك إعادة الإرسال الآن');
      expect(ar.authOtpResendIn(2), 'إعادة الإرسال بعد ثانيتين');
      expect(ar.authOtpResendIn(5), 'إعادة الإرسال بعد 5 ثوانٍ');
      expect(ar.authOtpResendIn(11), 'إعادة الإرسال بعد 11 ثانية');
    });
  });

  group('theme (section 5)', () {
    test('tokens match packages/brand/tokens.json', () {
      final tokens = jsonDecode(File('../../packages/brand/tokens.json').readAsStringSync());
      Color hex(String h) => Color(int.parse('FF${h.substring(1)}', radix: 16));
      expect(FitColors.ember, hex(tokens['color']['ember']));
      expect(FitColors.ink, hex(tokens['color']['ink']));
      expect(FitRadius.card, (tokens['radius']['card'] as num).toDouble());
    });

    test('dark is ink background with ember primary and ink-on-ember text', () {
      expect(AppTheme.dark.scaffoldBackgroundColor, FitColors.ink);
      expect(AppTheme.dark.colorScheme.primary, FitColors.ember);
      expect(AppTheme.dark.colorScheme.onPrimary, FitColors.ink);
      expect(AppTheme.light.scaffoldBackgroundColor, FitColors.sand);
      expect(AppTheme.vvip.colorScheme.primary, FitColors.vvipGold);
    });
  });
}
