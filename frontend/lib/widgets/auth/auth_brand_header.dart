import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';

/// Shared SpiceCraft Kitchen brand hero header used across auth screens.
class AuthBrandHeader extends StatelessWidget {
  const AuthBrandHeader({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: compact ? 54 : 68,
          height: compact ? 54 : 68,
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [AppColors.primary, Color(0xFFFF5E3A)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(compact ? 16 : 20),
            boxShadow: [
              BoxShadow(
                color: AppColors.primary.withValues(alpha: 0.28),
                blurRadius: 18,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Icon(
            Icons.restaurant_menu_rounded,
            color: Colors.white,
            size: compact ? 28 : 34,
          ),
        ),
        SizedBox(height: compact ? 10 : 16),
        Text(
          RestaurantProfile.name,
          textAlign: TextAlign.center,
          style: compact
              ? AppTextStyles.h2
              : AppTextStyles.h1,
        ),
        const SizedBox(height: 4),
        const Text(
          RestaurantProfile.tagline,
          textAlign: TextAlign.center,
          style: AppTextStyles.bodyMuted,
        ),
        if (!compact) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 12,
              vertical: 6,
            ),
            decoration: BoxDecoration(
              color: AppColors.secondary,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppColors.border),
            ),
            child: const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.star_rounded,
                  color: AppColors.starGold,
                  size: 16,
                ),
                SizedBox(width: 4),
                Flexible(
                  child: Text(
                    '${RestaurantProfile.rating} • Delivered in ${RestaurantProfile.deliveryTime}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.caption,
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}
