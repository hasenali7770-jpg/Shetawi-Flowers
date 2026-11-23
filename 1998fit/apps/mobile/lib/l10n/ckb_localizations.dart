import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoLocalizations, GlobalCupertinoLocalizations;
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:material_ui/material_ui.dart' show MaterialLocalizations, GlobalMaterialLocalizations;

/// Flutter's Material/Cupertino/Widgets localizations do not ship Central Kurdish (ckb). Per section 10 we
/// register delegates that reuse the Arabic framework strings for ckb and force RTL. App strings come from
/// our own ARB catalog (lib/l10n/app_ckb.arb), which falls back to Arabic for missing keys.

bool _isCkb(Locale l) => l.languageCode == 'ckb';

class CkbMaterialLocalizationsDelegate extends LocalizationsDelegate<MaterialLocalizations> {
  const CkbMaterialLocalizationsDelegate();
  @override
  bool isSupported(Locale locale) => _isCkb(locale);
  @override
  Future<MaterialLocalizations> load(Locale locale) => GlobalMaterialLocalizations.delegate.load(const Locale('ar'));
  @override
  bool shouldReload(covariant LocalizationsDelegate<MaterialLocalizations> old) => false;
}

class CkbCupertinoLocalizationsDelegate extends LocalizationsDelegate<CupertinoLocalizations> {
  const CkbCupertinoLocalizationsDelegate();
  @override
  bool isSupported(Locale locale) => _isCkb(locale);
  @override
  Future<CupertinoLocalizations> load(Locale locale) => GlobalCupertinoLocalizations.delegate.load(const Locale('ar'));
  @override
  bool shouldReload(covariant LocalizationsDelegate<CupertinoLocalizations> old) => false;
}

/// Arabic WidgetsLocalizations already report TextDirection.rtl, which is what ckb needs.
class CkbWidgetsLocalizationsDelegate extends LocalizationsDelegate<WidgetsLocalizations> {
  const CkbWidgetsLocalizationsDelegate();
  @override
  bool isSupported(Locale locale) => _isCkb(locale);
  @override
  Future<WidgetsLocalizations> load(Locale locale) => GlobalWidgetsLocalizations.delegate.load(const Locale('ar'));
  @override
  bool shouldReload(covariant LocalizationsDelegate<WidgetsLocalizations> old) => false;
}

const ckbDelegates = <LocalizationsDelegate<dynamic>>[
  CkbMaterialLocalizationsDelegate(),
  CkbCupertinoLocalizationsDelegate(),
  CkbWidgetsLocalizationsDelegate(),
];
