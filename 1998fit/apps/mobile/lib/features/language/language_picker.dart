import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/locale_controller.dart';
import '../../l10n/gen/app_localizations.dart';
import '../../theme/tokens.g.dart';
import '../../widgets/logo.dart';

/// First-launch language picker (section 9.1). Selecting switches locale + direction instantly.
class LanguagePicker extends ConsumerWidget {
  const LanguagePicker({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final options = [
      (const Locale('ar'), l10n.languageArabic),
      (const Locale('en'), l10n.languageEnglish),
      (const Locale('ckb'), l10n.languageKurdish),
    ];
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsetsDirectional.all(FitSpace.s6),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: FitSpace.s8),
              const Center(child: FitLogo()),
              const SizedBox(height: FitSpace.s6),
              Text(l10n.languagePickerTitle, style: Theme.of(context).textTheme.headlineMedium, textAlign: TextAlign.center),
              const SizedBox(height: FitSpace.s2),
              Text(l10n.languagePickerSubtitle, style: Theme.of(context).textTheme.bodySmall, textAlign: TextAlign.center),
              const SizedBox(height: FitSpace.s8),
              for (final (locale, name) in options) ...[
                FilledButton.tonal(
                  key: ValueKey('lang-${locale.languageCode}'),
                  onPressed: () => ref.read(localeProvider.notifier).select(locale),
                  style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
                  child: Text(name, locale: locale),
                ),
                const SizedBox(height: FitSpace.s3),
              ],
              const Spacer(),
              Text(l10n.appName, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}
