import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';

/// Shared Foodie cloche icon + wordmark brand header for Login and OTP screens.
class AuthBrandHeader extends StatelessWidget {
  const AuthBrandHeader({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final scale = compact ? 0.78 : 1.0;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        CustomPaint(
          size: Size(68 * scale, 34 * scale),
          painter: _FoodieClochePainter(
            primaryColor: AppColors.primary,
            accentColor: AppColors.primaryDark.withValues(alpha: 0.72),
          ),
        ),
        SizedBox(height: compact ? 2 : 4),
        Text(
          'Foodie',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 34 * scale,
            fontWeight: FontWeight.w900,
            color: AppColors.textDark,
            height: 1.0,
            letterSpacing: -0.9,
          ),
        ),
        SizedBox(height: 3 * scale),
        CustomPaint(
          size: Size(92 * scale, 7 * scale),
          painter: const _FoodieUnderlinePainter(color: AppColors.primary),
        ),
      ],
    );
  }
}

class _FoodieClochePainter extends CustomPainter {
  const _FoodieClochePainter({
    required this.primaryColor,
    required this.accentColor,
  });

  final Color primaryColor;
  final Color accentColor;

  @override
  void paint(Canvas canvas, Size size) {
    final fillPaint = Paint()
      ..color = primaryColor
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
      ..color = primaryColor
      ..strokeWidth = size.height * 0.11
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(size.width * 0.21, size.height * 0.85),
      Offset(size.width * 0.91, size.height * 0.83),
      trayPaint,
    );

    // Speed motion dashes on the left
    final dashPaint = Paint()
      ..color = accentColor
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
  bool shouldRepaint(covariant _FoodieClochePainter oldDelegate) =>
      primaryColor != oldDelegate.primaryColor ||
      accentColor != oldDelegate.accentColor;
}

class _FoodieUnderlinePainter extends CustomPainter {
  const _FoodieUnderlinePainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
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
  bool shouldRepaint(covariant _FoodieUnderlinePainter oldDelegate) =>
      color != oldDelegate.color;
}
