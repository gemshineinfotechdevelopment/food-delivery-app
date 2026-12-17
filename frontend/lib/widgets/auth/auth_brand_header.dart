import 'package:material_ui/material_ui.dart';

/// Shared Foodie cloche icon + wordmark brand header for Login and OTP screens.
class AuthBrandHeader extends StatelessWidget {
  const AuthBrandHeader({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final scale = compact ? 0.78 : 1.0;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        CustomPaint(
          size: Size(68 * scale, 34 * scale),
          painter: const _FoodieClochePainter(),
        ),
        SizedBox(height: compact ? 2 : 4),
        Text(
          'Foodie',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 34 * scale,
            fontWeight: FontWeight.w900,
            color: const Color(0xFF5D0F0F),
            height: 1.0,
            letterSpacing: -0.9,
          ),
        ),
        SizedBox(height: 3 * scale),
        CustomPaint(
          size: Size(92 * scale, 7 * scale),
          painter: const _FoodieUnderlinePainter(),
        ),
      ],
    );
  }
}

class _FoodieClochePainter extends CustomPainter {
  const _FoodieClochePainter();

  @override
  void paint(Canvas canvas, Size size) {
    const orangeRed = Color(0xFFF0441A);
    const amber = Color(0xFFF59E0B);

    final fillPaint = Paint()
      ..color = orangeRed
      ..style = PaintingStyle.fill;

    // Small cloche knob on top
    canvas.drawCircle(
      Offset(size.width * 0.56, size.height * 0.14),
      size.height * 0.11,
      fillPaint,
    );

    // Cloche dome
    final domeRect = Rect.fromCenter(
      center: Offset(size.width * 0.56, size.height * 0.74),
      width: size.width * 0.64,
      height: size.height * 1.15,
    );
    canvas.drawArc(domeRect, 3.14159, 3.14159, true, fillPaint);

    // Serving tray line
    final trayPaint = Paint()
      ..color = orangeRed
      ..strokeWidth = size.height * 0.11
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(size.width * 0.21, size.height * 0.85),
      Offset(size.width * 0.91, size.height * 0.83),
      trayPaint,
    );

    // Speed motion dashes on the left
    final dashPaint = Paint()
      ..color = amber
      ..strokeWidth = size.height * 0.10
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(size.width * 0.06, size.height * 0.44),
      Offset(size.width * 0.20, size.height * 0.44),
      dashPaint,
    );
    canvas.drawLine(
      Offset(0, size.height * 0.66),
      Offset(size.width * 0.17, size.height * 0.66),
      dashPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _FoodieUnderlinePainter extends CustomPainter {
  const _FoodieUnderlinePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFFF59E0B)
      ..strokeWidth = size.height * 0.48
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    final path = Path()
      ..moveTo(size.width * 0.04, size.height * 0.72)
      ..quadraticBezierTo(
        size.width * 0.50,
        size.height * 0.10,
        size.width * 0.96,
        size.height * 0.60,
      );
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
