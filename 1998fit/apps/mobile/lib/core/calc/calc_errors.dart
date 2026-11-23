import '../../l10n/gen/app_localizations.dart';

/// Maps calculator validation fields (packages/core vectors) to localized messages (section 11.1).
String calcErrorMessage(AppLocalizations l10n, String field) => switch (field) {
      'ageYears' => l10n.calcErrorAge,
      'weightKg' => l10n.calcErrorWeight,
      'heightCm' => l10n.calcErrorHeight,
      _ => l10n.errorValidation,
    };
