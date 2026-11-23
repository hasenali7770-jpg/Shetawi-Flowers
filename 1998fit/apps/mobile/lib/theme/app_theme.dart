import 'package:material_ui/material_ui.dart';

import 'tokens.g.dart';

/// Section 5 design system → Material 3 ThemeData. Dark is the default; light is a user option.
abstract final class AppTheme {
  static const _fallback = ['Noto Sans Arabic', 'Readex Pro'];

  static TextTheme _text(Color fg, Color muted) {
    TextStyle heading(double size) =>
        TextStyle(fontFamily: FitFonts.heading, fontFamilyFallback: const [FitFonts.body, ..._fallback], fontWeight: FontWeight.w700, fontSize: size, color: fg);
    TextStyle body(double size, [FontWeight w = FontWeight.w400, Color? c]) =>
        TextStyle(fontFamily: FitFonts.body, fontFamilyFallback: _fallback, fontWeight: w, fontSize: size, color: c ?? fg, height: 1.5);
    return TextTheme(
      displaySmall: heading(32),
      headlineMedium: heading(26),
      headlineSmall: heading(22),
      titleLarge: heading(20),
      titleMedium: body(16, FontWeight.w700),
      bodyLarge: body(16),
      bodyMedium: body(14),
      bodySmall: body(12, FontWeight.w400, muted),
      labelLarge: body(15, FontWeight.w500),
    );
  }

  static ThemeData _build({required Brightness brightness, required Color bg, required Color card, required Color field, required Color fg, required Color muted}) {
    final scheme = ColorScheme(
      brightness: brightness,
      primary: FitColors.ember,
      onPrimary: FitColors.ink, // ink on ember passes 4.5:1; sand on ember does not
      secondary: FitColors.ember,
      onSecondary: FitColors.ink,
      error: FitColors.warn,
      onError: FitColors.warnBg,
      surface: bg,
      onSurface: fg,
      surfaceContainer: card,
      surfaceContainerHighest: field,
      onSurfaceVariant: muted,
      outline: FitColors.surface3,
    );
    RoundedRectangleBorder rounded(double r) => RoundedRectangleBorder(borderRadius: BorderRadius.circular(r));
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: bg,
      textTheme: _text(fg, muted),
      materialTapTargetSize: MaterialTapTargetSize.padded,
      cardTheme: CardThemeData(color: card, elevation: 0, margin: EdgeInsets.zero, shape: rounded(FitRadius.card)),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: FitColors.ember,
          foregroundColor: FitColors.ink,
          minimumSize: const Size(kMinTouchTarget, 52),
          shape: rounded(FitRadius.button),
          textStyle: const TextStyle(fontFamily: FitFonts.body, fontWeight: FontWeight.w700, fontSize: 16),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: field,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(FitRadius.input), borderSide: BorderSide.none),
      ),
      chipTheme: ChipThemeData(backgroundColor: field, shape: rounded(FitRadius.chip)),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: card,
        indicatorColor: FitColors.ember.withValues(alpha: 0.18),
        height: 68,
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(color: s.contains(WidgetState.selected) ? FitColors.ember : muted),
        ),
      ),
    );
  }

  static final dark = _build(
    brightness: Brightness.dark,
    bg: FitColors.ink,
    card: FitColors.surface,
    field: FitColors.surface2,
    fg: FitColors.sand,
    muted: FitColors.muted,
  );

  static final light = _build(
    brightness: Brightness.light,
    bg: FitColors.sand,
    card: const Color(0xFFFFFFFF),
    field: const Color(0xFFEBE5DA),
    fg: FitColors.ink,
    muted: FitColors.mutedOnSand,
  );

  /// VVIP surfaces only (section 9.15).
  static final vvip = dark.copyWith(
    scaffoldBackgroundColor: FitColors.vvipBg,
    colorScheme: dark.colorScheme.copyWith(primary: FitColors.vvipGold, onPrimary: FitColors.vvipBg, surface: FitColors.vvipBg),
  );
}
