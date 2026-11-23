import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app/app.dart';
import 'app/locale_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final saved = await LocaleController.loadSaved();
  runApp(ProviderScope(
    overrides: [localeProvider.overrideWith(() => LocaleController(saved))],
    child: const FitApp(),
  ));
}
