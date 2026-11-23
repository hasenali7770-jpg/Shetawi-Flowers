import 'package:material_ui/material_ui.dart';

import '../l10n/gen/app_localizations.dart';
import '../theme/tokens.g.dart';

class OfflineBanner extends StatelessWidget {
  const OfflineBanner({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
        liveRegion: true,
        child: Container(
          width: double.infinity,
          color: FitColors.warnBg,
          padding: const EdgeInsetsDirectional.symmetric(horizontal: FitSpace.s4, vertical: FitSpace.s2),
          child: Text(
            AppLocalizations.of(context).offlineBanner,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: FitColors.warn),
          ),
        ),
      );
}
