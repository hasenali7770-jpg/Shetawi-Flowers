import '../text/digits.dart';

class ParsedReps {
  final int repsMin;
  final int? repsMax, timeSecMin, timeSecMax;
  final bool perSide;
  const ParsedReps(this.repsMin, this.repsMax, this.timeSecMin, this.timeSecMax, this.perSide);
}

final _seconds = RegExp(r'(ثانية|ثواني|ثوان|sec|secs|seconds|s|چرکە)\s*$', caseSensitive: false);
final _perSide = RegExp(r'(لكل\s+(رجل|يد|جهة|جانب)|per\s+(leg|side|arm)|each\s+(leg|side|arm))\s*$', caseSensitive: false);

/// Port of packages/core/src/validators/reps.ts.
ParsedReps? parseRepString(String raw) {
  var s = toWesternDigits(raw).trim();
  var perSide = false, isTime = false;
  if (_perSide.hasMatch(s)) {
    perSide = true;
    s = s.replaceAll(_perSide, '').trim();
  }
  if (_seconds.hasMatch(s)) {
    isTime = true;
    s = s.replaceAll(_seconds, '').trim();
  }
  final m = RegExp(r'^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$').firstMatch(s);
  if (m == null) return null;
  final a = int.parse(m[1]!);
  final b = m[2] != null ? int.parse(m[2]!) : null;
  if (b != null && b < a) return null;
  return isTime ? ParsedReps(0, null, a, b, perSide) : ParsedReps(a, b, null, null, perSide);
}
