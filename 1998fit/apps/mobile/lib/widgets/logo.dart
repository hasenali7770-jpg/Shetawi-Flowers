import 'package:material_ui/material_ui.dart';

import '../theme/tokens.g.dart';

/// "98" monogram (packages/brand/logo.svg) drawn natively so it needs no SVG dependency.
class FitLogo extends StatelessWidget {
  const FitLogo({super.key, this.size = 72, this.color = FitColors.ember});
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) => Semantics(
        label: '1998 FIT',
        image: true,
        child: CustomPaint(size: Size.square(size), painter: _LogoPainter(color)),
      );
}

class _LogoPainter extends CustomPainter {
  _LogoPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width / 120;
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 10 * s
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(Offset(38 * s, 44 * s), 18 * s, p);
    canvas.drawLine(Offset(56 * s, 44 * s), Offset(56 * s, 94 * s), p);
    canvas.drawCircle(Offset(88 * s, 37 * s), 13 * s, p);
    canvas.drawCircle(Offset(88 * s, 74 * s), 18 * s, p);
  }

  @override
  bool shouldRepaint(_LogoPainter old) => old.color != color;
}
