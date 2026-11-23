import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../features/home/home_shell.dart';
import '../features/language/language_picker.dart';
import '../l10n/ckb_localizations.dart';
import '../l10n/gen/app_localizations.dart';
import '../theme/app_theme.dart';
import 'locale_controller.dart';

/// Use this list — not the generated AppLocalizations.localizationsDelegates, which still points at the
/// pre-3.47 framework delegates — wherever a MaterialApp is built (app and tests).
const appLocalizationsDelegates = <LocalizationsDelegate<dynamic>>[
  AppLocalizations.delegate,
  ...ckbDelegates,
  GlobalMaterialLocalizations.delegate,
  GlobalCupertinoLocalizations.delegate,
  GlobalWidgetsLocalizations.delegate,
];

class FitApp extends ConsumerWidget {
  const FitApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      onGenerateTitle: (c) => AppLocalizations.of(c).appName,
      theme: AppTheme.light,
      darkTheme: AppTheme.dark,
      themeMode: ThemeMode.dark,
      locale: locale ?? const Locale('ar'),
      supportedLocales: supportedLocales,
      localizationsDelegates: appLocalizationsDelegates,
      // Section 2: dynamic type up to 130% without clipping — clamp beyond that.
      builder: (context, child) {
        final mq = MediaQuery.of(context);
        return MediaQuery(
          data: mq.copyWith(textScaler: mq.textScaler.clamp(maxScaleFactor: 1.3)),
          child: child!,
        );
      },
      home: locale == null ? const LanguagePicker() : const HomeShell(),
    );
  }
}
