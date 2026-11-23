import 'package:material_ui/material_ui.dart';

import '../l10n/gen/app_localizations.dart';
import '../theme/tokens.g.dart';

/// «تقريبي / Approx. / نزیکەیی» — shown next to any nutrition value flagged approximate (section 2).
class ApproxBadge extends StatelessWidget {
  const ApproxBadge({super.key});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: FitSpace.s2, vertical: 2),
        decoration: BoxDecoration(color: FitColors.warnBg, borderRadius: BorderRadius.circular(FitRadius.chip)),
        child: Text(
          AppLocalizations.of(context).approxBadge,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(color: FitColors.warn),
        ),
      );
}
