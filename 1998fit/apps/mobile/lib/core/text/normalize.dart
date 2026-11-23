import 'digits.dart';

/// Must match packages/core/src/text/normalize.ts exactly (shared vectors in parsers.json).
String normalizeSearch(String input) => toWesternDigits(input)
    .replaceAll(RegExp('[ً-ٰٟۖ-ۭ]'), '')
    .replaceAll('ـ', '')
    .replaceAll(RegExp('[آأإٱ]'), 'ا')
    .replaceAll(RegExp('[ةەھ]'), 'ه')
    .replaceAll(RegExp('[ىی]'), 'ي')
    .replaceAll('ک', 'ك')
    .toLowerCase()
    .replaceAll(RegExp(r'\s+'), ' ')
    .trim();
