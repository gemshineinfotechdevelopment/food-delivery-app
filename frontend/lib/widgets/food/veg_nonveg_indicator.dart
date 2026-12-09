import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';

/// FSSAI-style dietary indicator badge (green for Veg, red for Non-Veg).
class VegNonVegIndicator extends StatelessWidget {
  const VegNonVegIndicator({
    super.key,
    required this.isVeg,
    this.size = 15,
    this.showLabel = false,
  });

  final bool isVeg;
  final double size;
  final bool showLabel;

  @override
  Widget build(BuildContext context) {
    final color = isVeg ? AppColors.success : AppColors.nonVegRed;
    final badge = Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: color, width: 1.5),
      ),
      child: Center(
        child: Container(
          width: size * 0.48,
          height: size * 0.48,
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
          ),
        ),
      ),
    );

    if (!showLabel) return badge;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        badge,
        const SizedBox(width: 6),
        Text(
          isVeg ? 'Pure Veg' : 'Non-Veg',
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ),
      ],
    );
  }
}
