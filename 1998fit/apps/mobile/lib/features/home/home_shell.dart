import 'package:material_ui/material_ui.dart';

import '../../l10n/gen/app_localizations.dart';
import '../../theme/tokens.g.dart';

/// Bottom navigation with the 5 approved items (section 5). Screens arrive in phase 2.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final tabs = [
      (Icons.home_outlined, Icons.home, l10n.navHome),
      (Icons.fitness_center_outlined, Icons.fitness_center, l10n.navWorkouts),
      (Icons.restaurant_outlined, Icons.restaurant, l10n.navNutrition),
      (Icons.insights_outlined, Icons.insights, l10n.navProgress),
      (Icons.qr_code_scanner_outlined, Icons.qr_code_scanner, l10n.navScanQr),
    ];
    return Scaffold(
      appBar: AppBar(title: Text(tabs[_index].$3)),
      body: Center(
        child: Padding(
          padding: const EdgeInsetsDirectional.all(FitSpace.s6),
          child: Text(l10n.comingSoon, style: Theme.of(context).textTheme.titleLarge),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          for (final (icon, selected, label) in tabs)
            NavigationDestination(icon: Icon(icon), selectedIcon: Icon(selected), label: label, tooltip: label),
        ],
      ),
    );
  }
}
