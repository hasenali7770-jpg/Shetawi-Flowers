import 'package:fit1998/app/app.dart';
import 'package:fit1998/core/calc/calc_errors.dart';
import 'package:fit1998/l10n/gen/app_localizations.dart';
import 'package:fit1998/widgets/approx_badge.dart';
import 'package:fit1998/widgets/logo.dart';
import 'package:fit1998/widgets/offline_banner.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

Widget wrap(Widget child, String locale) => MaterialApp(
      locale: Locale(locale),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: appLocalizationsDelegates,
      home: Scaffold(body: child),
    );

void main() {
  for (final (code, text) in [('ar', 'تقريبي'), ('en', 'Approx.'), ('ckb', 'نزیکەیی')]) {
    testWidgets('approx badge in $code', (t) async {
      await t.pumpWidget(wrap(const ApproxBadge(), code));
      await t.pumpAndSettle();
      expect(find.text(text), findsOneWidget);
    });
  }

  testWidgets('offline banner and logo have semantics', (t) async {
    await t.pumpWidget(wrap(const Column(children: [OfflineBanner(), FitLogo()]), 'en'));
    await t.pumpAndSettle();
    expect(find.text("You're offline — changes are saved and will sync later"), findsOneWidget);
    expect(find.bySemanticsLabel('1998 FIT'), findsOneWidget);
  });

  test('calculator errors map to localized messages', () async {
    final l = await AppLocalizations.delegate.load(const Locale('en'));
    expect(calcErrorMessage(l, 'ageYears'), 'Age must be between 18 and 80');
    expect(calcErrorMessage(l, 'weightKg'), contains('35'));
    expect(calcErrorMessage(l, 'heightCm'), contains('130'));
    expect(calcErrorMessage(l, 'other'), 'Some fields are invalid');
  });
}
