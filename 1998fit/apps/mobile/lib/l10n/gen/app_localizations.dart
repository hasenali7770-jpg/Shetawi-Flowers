import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_ckb.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'gen/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('ckb'),
    Locale('en'),
  ];

  /// Brand name, never translated
  ///
  /// In ar, this message translates to:
  /// **'1998 FIT'**
  String get appName;

  /// Language picker heading
  ///
  /// In ar, this message translates to:
  /// **'اختر لغتك'**
  String get languagePickerTitle;

  /// No description provided for @languagePickerSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'يمكنك تغييرها لاحقاً من الإعدادات'**
  String get languagePickerSubtitle;

  /// Native name, same in every locale
  ///
  /// In ar, this message translates to:
  /// **'العربية'**
  String get languageArabic;

  /// Native name
  ///
  /// In ar, this message translates to:
  /// **'English'**
  String get languageEnglish;

  /// Native name (Sorani)
  ///
  /// In ar, this message translates to:
  /// **'کوردی'**
  String get languageKurdish;

  /// No description provided for @retryButton.
  ///
  /// In ar, this message translates to:
  /// **'إعادة المحاولة'**
  String get retryButton;

  /// No description provided for @loadingLabel.
  ///
  /// In ar, this message translates to:
  /// **'جارٍ التحميل…'**
  String get loadingLabel;

  /// No description provided for @emptyGeneric.
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد شيء هنا بعد'**
  String get emptyGeneric;

  /// No description provided for @offlineBanner.
  ///
  /// In ar, this message translates to:
  /// **'أنت غير متصل — سيتم الحفظ والمزامنة لاحقاً'**
  String get offlineBanner;

  /// No description provided for @authSignInTitle.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول'**
  String get authSignInTitle;

  /// No description provided for @authPhoneLabel.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف'**
  String get authPhoneLabel;

  /// Iraqi mobile format example
  ///
  /// In ar, this message translates to:
  /// **'07XX XXX XXXX'**
  String get authPhoneHint;

  /// No description provided for @authEmailLabel.
  ///
  /// In ar, this message translates to:
  /// **'البريد الإلكتروني'**
  String get authEmailLabel;

  /// No description provided for @authUseEmail.
  ///
  /// In ar, this message translates to:
  /// **'استخدم البريد الإلكتروني'**
  String get authUseEmail;

  /// No description provided for @authUsePhone.
  ///
  /// In ar, this message translates to:
  /// **'استخدم رقم الهاتف'**
  String get authUsePhone;

  /// No description provided for @authSendCode.
  ///
  /// In ar, this message translates to:
  /// **'أرسل الرمز'**
  String get authSendCode;

  /// No description provided for @authOtpTitle.
  ///
  /// In ar, this message translates to:
  /// **'أدخل الرمز'**
  String get authOtpTitle;

  /// target = phone or email
  ///
  /// In ar, this message translates to:
  /// **'أرسلنا رمزاً من 6 أرقام إلى {target}'**
  String authOtpSentTo(String target);

  /// Countdown before the user may request a new code
  ///
  /// In ar, this message translates to:
  /// **'{seconds, plural, zero {يمكنك إعادة الإرسال الآن} one {إعادة الإرسال بعد ثانية واحدة} two {إعادة الإرسال بعد ثانيتين} few {إعادة الإرسال بعد {seconds} ثوانٍ} many {إعادة الإرسال بعد {seconds} ثانية} other {إعادة الإرسال بعد {seconds} ثانية}}'**
  String authOtpResendIn(int seconds);

  /// No description provided for @authVerify.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد'**
  String get authVerify;

  /// No description provided for @authSignOut.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الخروج'**
  String get authSignOut;

  /// No description provided for @authInvalidPhone.
  ///
  /// In ar, this message translates to:
  /// **'أدخل رقم موبايل عراقي صحيح'**
  String get authInvalidPhone;

  /// No description provided for @authInvalidEmail.
  ///
  /// In ar, this message translates to:
  /// **'أدخل بريداً إلكترونياً صحيحاً'**
  String get authInvalidEmail;

  /// No description provided for @errorOtpInvalid.
  ///
  /// In ar, this message translates to:
  /// **'الرمز غير صحيح أو انتهت صلاحيته'**
  String get errorOtpInvalid;

  /// No description provided for @errorOtpLocked.
  ///
  /// In ar, this message translates to:
  /// **'محاولات كثيرة. حاول مرة أخرى بعد 15 دقيقة'**
  String get errorOtpLocked;

  /// No description provided for @errorRateLimited.
  ///
  /// In ar, this message translates to:
  /// **'طلبات كثيرة، انتظر قليلاً ثم حاول مجدداً'**
  String get errorRateLimited;

  /// No description provided for @errorUnauthorized.
  ///
  /// In ar, this message translates to:
  /// **'يجب تسجيل الدخول'**
  String get errorUnauthorized;

  /// No description provided for @errorForbidden.
  ///
  /// In ar, this message translates to:
  /// **'ليست لديك صلاحية لهذا الإجراء'**
  String get errorForbidden;

  /// No description provided for @errorNotFound.
  ///
  /// In ar, this message translates to:
  /// **'غير موجود'**
  String get errorNotFound;

  /// No description provided for @errorValidation.
  ///
  /// In ar, this message translates to:
  /// **'بعض البيانات غير صحيحة'**
  String get errorValidation;

  /// No description provided for @errorConflict.
  ///
  /// In ar, this message translates to:
  /// **'هذا العنصر موجود مسبقاً'**
  String get errorConflict;

  /// No description provided for @errorInternal.
  ///
  /// In ar, this message translates to:
  /// **'حدث خطأ غير متوقع'**
  String get errorInternal;

  /// No description provided for @errorInviteInvalid.
  ///
  /// In ar, this message translates to:
  /// **'الدعوة غير صالحة أو منتهية'**
  String get errorInviteInvalid;

  /// No description provided for @errorInviteMismatch.
  ///
  /// In ar, this message translates to:
  /// **'هذه الدعوة مرسلة لرقم أو بريد آخر'**
  String get errorInviteMismatch;

  /// No description provided for @errorUnderage.
  ///
  /// In ar, this message translates to:
  /// **'التطبيق متاح حالياً لمن عمرهم 18 سنة فأكثر فقط'**
  String get errorUnderage;

  /// No description provided for @calcErrorAge.
  ///
  /// In ar, this message translates to:
  /// **'العمر يجب أن يكون بين 18 و 80'**
  String get calcErrorAge;

  /// No description provided for @calcErrorWeight.
  ///
  /// In ar, this message translates to:
  /// **'الوزن يجب أن يكون بين 35 و 250 كغم'**
  String get calcErrorWeight;

  /// No description provided for @calcErrorHeight.
  ///
  /// In ar, this message translates to:
  /// **'الطول يجب أن يكون بين 130 و 220 سم'**
  String get calcErrorHeight;

  /// Badge on approximate nutrition values
  ///
  /// In ar, this message translates to:
  /// **'تقريبي'**
  String get approxBadge;

  /// No description provided for @navHome.
  ///
  /// In ar, this message translates to:
  /// **'الرئيسية'**
  String get navHome;

  /// No description provided for @navWorkouts.
  ///
  /// In ar, this message translates to:
  /// **'التمارين'**
  String get navWorkouts;

  /// No description provided for @navNutrition.
  ///
  /// In ar, this message translates to:
  /// **'التغذية'**
  String get navNutrition;

  /// No description provided for @navProgress.
  ///
  /// In ar, this message translates to:
  /// **'التقدّم'**
  String get navProgress;

  /// No description provided for @navScanQr.
  ///
  /// In ar, this message translates to:
  /// **'مسح QR'**
  String get navScanQr;

  /// No description provided for @comingSoon.
  ///
  /// In ar, this message translates to:
  /// **'قريباً'**
  String get comingSoon;

  /// No description provided for @webCoachWorkspace.
  ///
  /// In ar, this message translates to:
  /// **'مساحة المدرب'**
  String get webCoachWorkspace;

  /// No description provided for @webOwnerDashboard.
  ///
  /// In ar, this message translates to:
  /// **'لوحة المالك'**
  String get webOwnerDashboard;

  /// No description provided for @webSignedInAs.
  ///
  /// In ar, this message translates to:
  /// **'مسجّل باسم {name}'**
  String webSignedInAs(String name);

  /// No description provided for @webYourMemberships.
  ///
  /// In ar, this message translates to:
  /// **'عضوياتك'**
  String get webYourMemberships;

  /// No description provided for @settingsLanguage.
  ///
  /// In ar, this message translates to:
  /// **'اللغة'**
  String get settingsLanguage;

  /// No description provided for @settingsTheme.
  ///
  /// In ar, this message translates to:
  /// **'المظهر'**
  String get settingsTheme;

  /// No description provided for @themeDark.
  ///
  /// In ar, this message translates to:
  /// **'داكن'**
  String get themeDark;

  /// No description provided for @themeLight.
  ///
  /// In ar, this message translates to:
  /// **'فاتح'**
  String get themeLight;

  /// No description provided for @roleOwner.
  ///
  /// In ar, this message translates to:
  /// **'المالك'**
  String get roleOwner;

  /// No description provided for @roleManager.
  ///
  /// In ar, this message translates to:
  /// **'المدير'**
  String get roleManager;

  /// No description provided for @roleHeadCoach.
  ///
  /// In ar, this message translates to:
  /// **'المدرب الرئيسي'**
  String get roleHeadCoach;

  /// No description provided for @roleCoach.
  ///
  /// In ar, this message translates to:
  /// **'مدرب'**
  String get roleCoach;

  /// No description provided for @roleNutritionist.
  ///
  /// In ar, this message translates to:
  /// **'أخصائي تغذية'**
  String get roleNutritionist;

  /// No description provided for @roleReception.
  ///
  /// In ar, this message translates to:
  /// **'الاستقبال'**
  String get roleReception;

  /// No description provided for @roleMember.
  ///
  /// In ar, this message translates to:
  /// **'لاعب'**
  String get roleMember;

  /// No description provided for @rolePlatformAdmin.
  ///
  /// In ar, this message translates to:
  /// **'إدارة المنصة'**
  String get rolePlatformAdmin;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'ckb', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'ckb':
      return AppLocalizationsCkb();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
