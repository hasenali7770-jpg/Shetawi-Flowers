import '../text/digits.dart';

/// Normalise an Iraqi mobile number to E.164 (+9647XXXXXXXXX); null if invalid.
String? normalizeIraqiPhone(String raw) {
  final s = toWesternDigits(raw).replaceAll(RegExp(r'[\s\-().]'), '');
  String national;
  if (RegExp(r'^\+964\d+$').hasMatch(s)) {
    national = s.substring(4);
  } else if (RegExp(r'^00964\d+$').hasMatch(s)) {
    national = s.substring(5);
  } else if (RegExp(r'^0\d+$').hasMatch(s)) {
    national = s.substring(1);
  } else if (RegExp(r'^\d+$').hasMatch(s)) {
    national = s;
  } else {
    return null;
  }
  if (national.startsWith('0')) national = national.substring(1);
  return RegExp(r'^7\d{9}$').hasMatch(national) ? '+964$national' : null;
}
