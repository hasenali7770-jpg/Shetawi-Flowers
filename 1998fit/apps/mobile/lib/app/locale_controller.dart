import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

const supportedLocales = [Locale('ar'), Locale('en'), Locale('ckb')];
const _prefKey = 'locale';

/// Null until the user picks a language on first launch (section 9.1). Persisted locally; synced to
/// User.locale after login (phase 2).
class LocaleController extends Notifier<Locale?> {
  LocaleController([this._initial]);
  final Locale? _initial;

  @override
  Locale? build() => _initial;

  Future<void> select(Locale locale) async {
    state = locale;
    try {
      (await SharedPreferences.getInstance()).setString(_prefKey, locale.languageCode);
    } catch (_) {
      // storage unavailable: keep the in-memory choice
    }
  }

  static Future<Locale?> loadSaved() async {
    try {
      final code = (await SharedPreferences.getInstance()).getString(_prefKey);
      return supportedLocales.where((l) => l.languageCode == code).firstOrNull;
    } catch (_) {
      return null;
    }
  }
}

final localeProvider = NotifierProvider<LocaleController, Locale?>(LocaleController.new);
