import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/meal_time_model.dart';
import '../common/custom_app_button.dart';

/// Customer-friendly card displaying a primary meal window (Breakfast, Lunch, Dinner)
/// with its food image, live availability badge, hours, next available time, and Order Now CTA.
class MealMenuCard extends StatelessWidget {
  const MealMenuCard({
    super.key,
    required this.slot,
    required this.imageUrl,
    required this.isAvailable,
    required this.dishCount,
    this.onOrderNow,
  });

  final MealTimeSlot slot;
  final String imageUrl;
  final bool isAvailable;
  final int dishCount;
  final VoidCallback? onOrderNow;

  String _nextAvailableLabel() {
    if (!slot.isActive || slot.manualOverride == 'disabled') {
      return 'Currently disabled by admin';
    }
    final nextTime = slot.nextOpenTime?.trim();
    if (nextTime != null && nextTime.isNotEmpty) {
      return 'Next available: $nextTime';
    }
    return 'Next available: ${slot.openTimeLabel}';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: isAvailable
              ? AppColors.success.withValues(alpha: 0.35)
              : AppColors.border,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            child: SizedBox(
              width: 88,
              height: 88,
              child: FoodImageWidget(
                imageUrl: imageUrl,
                cacheWidth: 480,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        slot.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTextStyles.h3,
                      ),
                    ),
                    const SizedBox(width: 8),
                    MealAvailabilityBadge(isAvailable: isAvailable),
                  ],
                ),
                const SizedBox(height: 5),
                Row(
                  children: [
                    const Icon(
                      Icons.schedule_rounded,
                      size: 14,
                      color: AppColors.textMuted,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        slot.formattedWindow,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTextStyles.caption.copyWith(
                          color: AppColors.textDark,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(
                  isAvailable
                      ? '$dishCount fresh ${dishCount == 1 ? 'dish' : 'dishes'} ready now'
                      : _nextAvailableLabel(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.caption.copyWith(
                    color: isAvailable
                        ? AppColors.success
                        : AppColors.textMuted,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  height: 34,
                  child: ElevatedButton(
                    onPressed: isAvailable ? onOrderNow : null,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: isAvailable
                          ? AppColors.success
                          : const Color(0xFFE5E7EB),
                      disabledBackgroundColor: const Color(0xFFE5E7EB),
                      foregroundColor: Colors.white,
                      disabledForegroundColor: const Color(0xFF6B7280),
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: const Text(
                      'Order Now',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Reusable availability badge: green "Available" or grey "Unavailable".
class MealAvailabilityBadge extends StatelessWidget {
  const MealAvailabilityBadge({super.key, required this.isAvailable});

  final bool isAvailable;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: isAvailable ? AppColors.successSoft : const Color(0xFFF3F4F6),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isAvailable
              ? AppColors.success.withValues(alpha: 0.35)
              : const Color(0xFFD1D5DB),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: isAvailable ? AppColors.success : const Color(0xFF9CA3AF),
            ),
          ),
          const SizedBox(width: 5),
          Text(
            isAvailable ? 'Available' : 'Unavailable',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.2,
              color: isAvailable ? AppColors.success : const Color(0xFF4B5563),
            ),
          ),
        ],
      ),
    );
  }
}
