// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Central Kurdish (`ckb`).
class AppLocalizationsCkb extends AppLocalizations {
  AppLocalizationsCkb([String locale = 'ckb']) : super(locale);

  @override
  String get appName => '1998 FIT';

  @override
  String get languagePickerTitle => 'زمانەکەت هەڵبژێرە';

  @override
  String get languagePickerSubtitle => 'دواتر دەتوانیت لە ڕێکخستنەکان بیگۆڕیت';

  @override
  String get languageArabic => 'العربية';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageKurdish => 'کوردی';

  @override
  String get retryButton => 'دووبارە هەوڵبدەرەوە';

  @override
  String get loadingLabel => 'چاوەڕێبە…';

  @override
  String get emptyGeneric => 'هێشتا هیچ شتێک لێرە نییە';

  @override
  String get offlineBanner =>
      'ئۆفلاینیت — گۆڕانکارییەکان پاشەکەوت دەکرێن و دواتر هاوکات دەکرێن';

  @override
  String get authSignInTitle => 'چوونەژوورەوە';

  @override
  String get authPhoneLabel => 'ژمارەی مۆبایل';

  @override
  String get authPhoneHint => '07XX XXX XXXX';

  @override
  String get authEmailLabel => 'ئیمەیڵ';

  @override
  String get authUseEmail => 'ئیمەیڵ بەکاربهێنە';

  @override
  String get authUsePhone => 'ژمارەی مۆبایل بەکاربهێنە';

  @override
  String get authSendCode => 'کۆد بنێرە';

  @override
  String get authOtpTitle => 'کۆدەکە بنووسە';

  @override
  String authOtpSentTo(String target) {
    return 'کۆدێکی 6 ژمارەییمان نارد بۆ $target';
  }

  @override
  String authOtpResendIn(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'دووبارە ناردن دوای $seconds چرکە',
      one: 'دووبارە ناردن دوای $seconds چرکە',
      zero: 'ئێستا دەتوانیت دووبارە بینێریت',
    );
    return '$_temp0';
  }

  @override
  String get authVerify => 'پشتڕاستکردنەوە';

  @override
  String get authSignOut => 'چوونەدەرەوە';

  @override
  String get authInvalidPhone => 'ژمارەیەکی مۆبایلی دروستی عێراق بنووسە';

  @override
  String get authInvalidEmail => 'ئیمەیڵێکی دروست بنووسە';

  @override
  String get errorOtpInvalid => 'کۆدەکە هەڵەیە یان بەسەرچووە';

  @override
  String get errorOtpLocked => 'هەوڵی زۆر. دوای 15 خولەک دووبارە هەوڵبدەرەوە';

  @override
  String get errorRateLimited =>
      'داواکاری زۆر — کەمێک چاوەڕێبە و دووبارە هەوڵبدەرەوە';

  @override
  String get errorUnauthorized => 'پێویستە بچیتە ژوورەوە';

  @override
  String get errorForbidden => 'مۆڵەتت نییە بۆ ئەم کارە';

  @override
  String get errorNotFound => 'نەدۆزرایەوە';

  @override
  String get errorValidation => 'هەندێک خانە هەڵەن';

  @override
  String get errorConflict => 'ئەمە پێشتر هەیە';

  @override
  String get errorInternal => 'هەڵەیەکی چاوەڕواننەکراو ڕوویدا';

  @override
  String get errorInviteInvalid => 'ئەم بانگهێشتە نادروستە یان بەسەرچووە';

  @override
  String get errorInviteMismatch => 'ئەم بانگهێشتە بۆ ژمارە یان ئیمەیڵێکی ترە';

  @override
  String get errorUnderage =>
      'ئێستا بەرنامەکە تەنها بۆ تەمەنی 18 ساڵ و سەرووترە';

  @override
  String get calcErrorAge => 'تەمەن دەبێت لە نێوان 18 و 80 بێت';

  @override
  String get calcErrorWeight => 'کێش دەبێت لە نێوان 35 و 250 کگم بێت';

  @override
  String get calcErrorHeight => 'باڵا دەبێت لە نێوان 130 و 220 سم بێت';

  @override
  String get approxBadge => 'نزیکەیی';

  @override
  String get navHome => 'سەرەکی';

  @override
  String get navWorkouts => 'ڕاهێنانەکان';

  @override
  String get navNutrition => 'خۆراک';

  @override
  String get navProgress => 'پێشکەوتن';

  @override
  String get navScanQr => 'سکانی QR';

  @override
  String get comingSoon => 'بەم زووانە';

  @override
  String get webCoachWorkspace => 'شوێنی کاری ڕاهێنەر';

  @override
  String get webOwnerDashboard => 'داشبۆردی خاوەن';

  @override
  String webSignedInAs(String name) {
    return 'چوویتە ژوورەوە وەک $name';
  }

  @override
  String get webYourMemberships => 'ئەندامێتییەکانت';

  @override
  String get settingsLanguage => 'زمان';

  @override
  String get settingsTheme => 'ڕووکار';

  @override
  String get themeDark => 'تاریک';

  @override
  String get themeLight => 'ڕووناک';

  @override
  String get roleOwner => 'خاوەن';

  @override
  String get roleManager => 'بەڕێوەبەر';

  @override
  String get roleHeadCoach => 'ڕاهێنەری سەرەکی';

  @override
  String get roleCoach => 'ڕاهێنەر';

  @override
  String get roleNutritionist => 'پسپۆڕی خۆراک';

  @override
  String get roleReception => 'پێشوازی';

  @override
  String get roleMember => 'یاریزان';

  @override
  String get rolePlatformAdmin => 'بەڕێوەبەری پلاتفۆرم';
}
