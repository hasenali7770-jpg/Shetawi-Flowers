import 'package:decimal/decimal.dart';
import 'package:rational/rational.dart';

/// Exact arithmetic helpers. Mirrors packages/core/src/calc/decimal.ts.
/// All intermediate maths uses [Rational] (exact); rounding only for storage/display.

Rational r(Object v) {
  if (v is Rational) return v;
  if (v is Decimal) return v.toRational();
  if (v is int) return Rational(BigInt.from(v));
  if (v is String) return Decimal.parse(v).toRational();
  if (v is double) return Decimal.parse(v.toString()).toRational();
  throw ArgumentError('Unsupported numeric value: $v');
}

final Rational _half = Rational.parse('0.5');

/// Round half away from zero to [dp] decimal places.
Decimal roundHalfAway(Object v, [int dp = 0]) {
  final x = r(v);
  final scale = Rational(BigInt.from(10).pow(dp));
  final scaled = x * scale;
  final absRounded = (scaled.abs() + _half).floor();
  final signed = scaled.signum < 0 ? -absRounded : absRounded;
  return (Rational(signed) / scale).toDecimal(scaleOnInfinitePrecision: dp);
}

/// Storage rounding: 2 dp.
Decimal toStored(Object v) => roundHalfAway(v, 2);

/// Display rounding: integer.
int toDisplay(Object v) => roundHalfAway(v, 0).toBigInt().toInt();

/// Decimal string without trailing zeros (matches decimal.js toString for terminating values).
String plain(Rational v) => v.toDecimal(scaleOnInfinitePrecision: 40).toString();

/// Fixed dp string, half away from zero.
String fixed(Object v, int dp) => roundHalfAway(v, dp).toStringAsFixed(dp);
