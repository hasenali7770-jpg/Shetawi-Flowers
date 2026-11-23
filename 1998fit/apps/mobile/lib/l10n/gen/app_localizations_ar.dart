// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appName => '1998 FIT';

  @override
  String get languagePickerTitle => 'اختر لغتك';

  @override
  String get languagePickerSubtitle => 'يمكنك تغييرها لاحقاً من الإعدادات';

  @override
  String get languageArabic => 'العربية';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageKurdish => 'کوردی';

  @override
  String get retryButton => 'إعادة المحاولة';

  @override
  String get loadingLabel => 'جارٍ التحميل…';

  @override
  String get emptyGeneric => 'لا يوجد شيء هنا بعد';

  @override
  String get offlineBanner => 'أنت غير متصل — سيتم الحفظ والمزامنة لاحقاً';

  @override
  String get authSignInTitle => 'تسجيل الدخول';

  @override
  String get authPhoneLabel => 'رقم الهاتف';

  @override
  String get authPhoneHint => '07XX XXX XXXX';

  @override
  String get authEmailLabel => 'البريد الإلكتروني';

  @override
  String get authUseEmail => 'استخدم البريد الإلكتروني';

  @override
  String get authUsePhone => 'استخدم رقم الهاتف';

  @override
  String get authSendCode => 'أرسل الرمز';

  @override
  String get authOtpTitle => 'أدخل الرمز';

  @override
  String authOtpSentTo(String target) {
    return 'أرسلنا رمزاً من 6 أرقام إلى $target';
  }

  @override
  String authOtpResendIn(int seconds) {
    String _temp0 = intl.Intl.pluralLogic(
      seconds,
      locale: localeName,
      other: 'إعادة الإرسال بعد $seconds ثانية',
      many: 'إعادة الإرسال بعد $seconds ثانية',
      few: 'إعادة الإرسال بعد $seconds ثوانٍ',
      two: 'إعادة الإرسال بعد ثانيتين',
      one: 'إعادة الإرسال بعد ثانية واحدة',
      zero: 'يمكنك إعادة الإرسال الآن',
    );
    return '$_temp0';
  }

  @override
  String get authVerify => 'تأكيد';

  @override
  String get authSignOut => 'تسجيل الخروج';

  @override
  String get authInvalidPhone => 'أدخل رقم موبايل عراقي صحيح';

  @override
  String get authInvalidEmail => 'أدخل بريداً إلكترونياً صحيحاً';

  @override
  String get errorOtpInvalid => 'الرمز غير صحيح أو انتهت صلاحيته';

  @override
  String get errorOtpLocked => 'محاولات كثيرة. حاول مرة أخرى بعد 15 دقيقة';

  @override
  String get errorRateLimited => 'طلبات كثيرة، انتظر قليلاً ثم حاول مجدداً';

  @override
  String get errorUnauthorized => 'يجب تسجيل الدخول';

  @override
  String get errorForbidden => 'ليست لديك صلاحية لهذا الإجراء';

  @override
  String get errorNotFound => 'غير موجود';

  @override
  String get errorValidation => 'بعض البيانات غير صحيحة';

  @override
  String get errorConflict => 'هذا العنصر موجود مسبقاً';

  @override
  String get errorInternal => 'حدث خطأ غير متوقع';

  @override
  String get errorInviteInvalid => 'الدعوة غير صالحة أو منتهية';

  @override
  String get errorInviteMismatch => 'هذه الدعوة مرسلة لرقم أو بريد آخر';

  @override
  String get errorUnderage => 'التطبيق متاح حالياً لمن عمرهم 18 سنة فأكثر فقط';

  @override
  String get calcErrorAge => 'العمر يجب أن يكون بين 18 و 80';

  @override
  String get calcErrorWeight => 'الوزن يجب أن يكون بين 35 و 250 كغم';

  @override
  String get calcErrorHeight => 'الطول يجب أن يكون بين 130 و 220 سم';

  @override
  String get approxBadge => 'تقريبي';

  @override
  String get navHome => 'الرئيسية';

  @override
  String get navWorkouts => 'التمارين';

  @override
  String get navNutrition => 'التغذية';

  @override
  String get navProgress => 'التقدّم';

  @override
  String get navScanQr => 'مسح QR';

  @override
  String get comingSoon => 'قريباً';

  @override
  String get webCoachWorkspace => 'مساحة المدرب';

  @override
  String get webOwnerDashboard => 'لوحة المالك';

  @override
  String webSignedInAs(String name) {
    return 'مسجّل باسم $name';
  }

  @override
  String get webYourMemberships => 'عضوياتك';

  @override
  String get settingsLanguage => 'اللغة';

  @override
  String get settingsTheme => 'المظهر';

  @override
  String get themeDark => 'داكن';

  @override
  String get themeLight => 'فاتح';

  @override
  String get roleOwner => 'المالك';

  @override
  String get roleManager => 'المدير';

  @override
  String get roleHeadCoach => 'المدرب الرئيسي';

  @override
  String get roleCoach => 'مدرب';

  @override
  String get roleNutritionist => 'أخصائي تغذية';

  @override
  String get roleReception => 'الاستقبال';

  @override
  String get roleMember => 'لاعب';

  @override
  String get rolePlatformAdmin => 'إدارة المنصة';
}
