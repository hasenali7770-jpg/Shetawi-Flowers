// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => '1998 FIT';

  @override
  String get languagePickerTitle => 'Choose your language';

  @override
  String get languagePickerSubtitle => 'You can change it later in Settings';

  @override
  String get languageArabic => 'العربية';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageKurdish => 'کوردی';

  @override
  String get retryButton => 'Retry';

  @override
  String get loadingLabel => 'Loading…';

  @override
  String get emptyGeneric => 'Nothing here yet';

  @override
  String get offlineBanner =>
      'You\'re offline — changes are saved and will sync later';

  @override
  String get authSignInTitle => 'Sign in';

  @override
  String get authPhoneLabel => 'Phone number';

  @override
  String get authPhoneHint => '07XX XXX XXXX';

  @override
  String get authEmailLabel => 'Email';

  @override
  String get authUseEmail => 'Use email instead';

  @override
  String get authUsePhone => 'Use phone instead';

  @override
  String get authSendCode => 'Send code';

  @override
  String get authOtpTitle => 'Enter the code';

  @override
  String authOtpSentTo(String target) {
    return 'We sent a 6-digit code to $target';
  }

  @override
  String authOtpResendIn(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'Resend in $seconds seconds',
      one: 'Resend in $seconds second',
      zero: 'You can resend now',
    );
    return '$_temp0';
  }

  @override
  String get authVerify => 'Verify';

  @override
  String get authSignOut => 'Sign out';

  @override
  String get authInvalidPhone => 'Enter a valid Iraqi mobile number';

  @override
  String get authInvalidEmail => 'Enter a valid email address';

  @override
  String get errorOtpInvalid => 'The code is wrong or has expired';

  @override
  String get errorOtpLocked => 'Too many attempts. Try again in 15 minutes';

  @override
  String get errorRateLimited =>
      'Too many requests — please wait and try again';

  @override
  String get errorUnauthorized => 'You need to sign in';

  @override
  String get errorForbidden => 'You don\'t have permission to do this';

  @override
  String get errorNotFound => 'Not found';

  @override
  String get errorValidation => 'Some fields are invalid';

  @override
  String get errorConflict => 'This already exists';

  @override
  String get errorInternal => 'Something went wrong';

  @override
  String get errorInviteInvalid => 'This invite is invalid or expired';

  @override
  String get errorInviteMismatch =>
      'This invite was sent to a different phone or email';

  @override
  String get errorUnderage =>
      'For now the app is only for people aged 18 and over';

  @override
  String get calcErrorAge => 'Age must be between 18 and 80';

  @override
  String get calcErrorWeight => 'Weight must be between 35 and 250 kg';

  @override
  String get calcErrorHeight => 'Height must be between 130 and 220 cm';

  @override
  String get approxBadge => 'Approx.';

  @override
  String get navHome => 'Home';

  @override
  String get navWorkouts => 'Workouts';

  @override
  String get navNutrition => 'Nutrition';

  @override
  String get navProgress => 'Progress';

  @override
  String get navScanQr => 'Scan QR';

  @override
  String get comingSoon => 'Coming soon';

  @override
  String get webCoachWorkspace => 'Coach workspace';

  @override
  String get webOwnerDashboard => 'Owner dashboard';

  @override
  String webSignedInAs(String name) {
    return 'Signed in as $name';
  }

  @override
  String get webYourMemberships => 'Your memberships';

  @override
  String get settingsLanguage => 'Language';

  @override
  String get settingsTheme => 'Theme';

  @override
  String get themeDark => 'Dark';

  @override
  String get themeLight => 'Light';

  @override
  String get roleOwner => 'Owner';

  @override
  String get roleManager => 'Manager';

  @override
  String get roleHeadCoach => 'Head coach';

  @override
  String get roleCoach => 'Coach';

  @override
  String get roleNutritionist => 'Nutritionist';

  @override
  String get roleReception => 'Reception';

  @override
  String get roleMember => 'Member';

  @override
  String get rolePlatformAdmin => 'Platform admin';
}
