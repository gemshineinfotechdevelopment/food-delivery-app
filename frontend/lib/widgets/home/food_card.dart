import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/food_model.dart';
import '../common/custom_app_button.dart';
import '../food/quantity_selector.dart';
import '../food/veg_nonveg_indicator.dart';

/// Standard vertical/featured dish card reused on Home, Categories, and Search.
class FoodCard extends StatelessWidget {
  const FoodCard({
    super.key,
    required this.food,
    required this.quantity,
    required this.onTap,
    required this.onAdd,
    required this.onIncrement,
    required this.onDecrement,
    this.width,
    this.isAvailable = true,
    this.unavailableBadgeLabel = 'Closed',
  });

  final FoodModel food;
  final int quantity;
  final VoidCallback onTap;
  final VoidCallback onAdd;
  final VoidCallback onIncrement;
  final VoidCallback onDecrement;
  final double? width;
  final bool isAvailable;
  final String unavailableBadgeLabel;

  static const double defaultWidth = 304;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: GrayscaleAvailabilityFilter(
        isAvailable: isAvailable,
        child: Container(
        width: width ?? defaultWidth,
        decoration: BoxDecoration(
          color: AppColors.secondary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(color: AppColors.border),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 12,
              offset: const Offset(0, 5),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(AppDimensions.radiusLg),
                  ),
                  child: SizedBox(
                    height: 128,
                    width: double.infinity,
                    child: FoodImageWidget(
                      imageUrl: food.imageUrl,
                      cacheWidth: 480,
                    ),
                  ),
                ),
                if (food.badge != null)
                  Positioned(
                    top: 10,
                    left: 10,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.textDark.withValues(alpha: 0.85),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        food.badge!,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                Positioned(
                  bottom: 8,
                  right: 8,
                  child: RatingWidget(rating: food.rating),
                ),
              ],
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            VegNonVegIndicator(isVeg: food.isVeg),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                food.category,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTextStyles.caption,
                              ),
                            ),
                            Text(
                              food.prepTime,
                              style: AppTextStyles.caption,
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          food.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTextStyles.title,
                        ),
                      ],
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Align(
                            alignment: Alignment.centerLeft,
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerLeft,
                              child: PriceWidget(
                                price: food.price,
                                originalPrice: food.originalPrice,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        if (isAvailable)
                          AddToCartButton(
                            quantity: quantity,
                            onAdd: onAdd,
                            onIncrement: onIncrement,
                            onDecrement: onDecrement,
                            compact: true,
                          )
                        else
                          _ClosedMealBadge(label: unavailableBadgeLabel),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        ),
      ),
    );
  }
}

/// Horizontal compact card for Best Sellers and list-style search/category rows.
class BestSellerCard extends StatelessWidget {
  const BestSellerCard({
    super.key,
    required this.food,
    required this.quantity,
    required this.onTap,
    required this.onAdd,
    required this.onIncrement,
    required this.onDecrement,
    this.width = 272,
    this.isAvailable = true,
    this.unavailableReason,
  });

  final FoodModel food;
  final int quantity;
  final VoidCallback onTap;
  final VoidCallback onAdd;
  final VoidCallback onIncrement;
  final VoidCallback onDecrement;
  final double? width;
  final bool isAvailable;
  final String? unavailableReason;

  static const double defaultWidth = 304;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: GrayscaleAvailabilityFilter(
        isAvailable: isAvailable,
        child: Container(
        width: width ?? defaultWidth,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: AppColors.secondary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(color: AppColors.border),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              child: SizedBox(
                width: 92,
                height: 92,
                child: FoodImageWidget(
                  imageUrl: food.imageUrl,
                  cacheWidth: 480,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      VegNonVegIndicator(isVeg: food.isVeg, size: 13),
                      const SizedBox(width: 6),
                      RatingWidget(rating: food.rating),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          food.prepTime,
                          textAlign: TextAlign.end,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTextStyles.caption,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    food.name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.title.copyWith(fontSize: 14),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Expanded(
                        child: PriceWidget(
                          price: food.price,
                          originalPrice: food.originalPrice,
                          fontSize: 15,
                        ),
                      ),
                      const SizedBox(width: 6),
                      if (isAvailable)
                        AddToCartButton(
                          quantity: quantity,
                          onAdd: onAdd,
                          onIncrement: onIncrement,
                          onDecrement: onDecrement,
                          compact: true,
                        )
                      else
                        const _ClosedMealBadge(),
                    ],
                  ),
                  if (!isAvailable && unavailableReason != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      unavailableReason!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppColors.nonVegRed,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
        ),
      ),
    );
  }
}

/// 2-column grid card for Recommended For You.
class RecommendedFoodCard extends StatelessWidget {
  const RecommendedFoodCard({
    super.key,
    required this.food,
    required this.quantity,
    required this.onTap,
    required this.onAdd,
    required this.onIncrement,
    required this.onDecrement,
    this.isAvailable = true,
    this.unavailableBadgeLabel = 'Closed',
  });

  final FoodModel food;
  final int quantity;
  final VoidCallback onTap;
  final VoidCallback onAdd;
  final VoidCallback onIncrement;
  final VoidCallback onDecrement;
  final bool isAvailable;
  final String unavailableBadgeLabel;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: GrayscaleAvailabilityFilter(
        isAvailable: isAvailable,
        child: Container(
        decoration: BoxDecoration(
          color: AppColors.secondary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(color: AppColors.border),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(AppDimensions.radiusLg),
                  ),
                  child: AspectRatio(
                    aspectRatio: 1.45,
                    child: FoodImageWidget(
                      imageUrl: food.imageUrl,
                      cacheWidth: 480,
                    ),
                  ),
                ),
                Positioned(
                  top: 8,
                  left: 8,
                  child: VegNonVegIndicator(isVeg: food.isVeg, size: 14),
                ),
                Positioned(
                  bottom: 8,
                  right: 8,
                  child: RatingWidget(rating: food.rating),
                ),
              ],
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          food.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTextStyles.title.copyWith(fontSize: 13.5),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          food.description,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: AppTextStyles.bodyMuted.copyWith(fontSize: 11),
                        ),
                      ],
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        PriceWidget(price: food.price, fontSize: 14.5),
                        if (isAvailable)
                          AddToCartButton(
                            quantity: quantity,
                            onAdd: onAdd,
                            onIncrement: onIncrement,
                            onDecrement: onDecrement,
                            compact: true,
                          )
                        else
                          _ClosedMealBadge(label: unavailableBadgeLabel),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        ),
      ),
    );
  }
}

class _ClosedMealBadge extends StatelessWidget {
  const _ClosedMealBadge({this.label = 'Closed'});

  final String label;

  @override
  Widget build(BuildContext context) {
    final isGreyUnavailable = label.toLowerCase() == 'unavailable';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: isGreyUnavailable
            ? const Color(0xFFF3F4F6)
            : AppColors.primarySoft,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: isGreyUnavailable
              ? const Color(0xFFD1D5DB)
              : AppColors.primary.withValues(alpha: 0.35),
        ),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
          color: isGreyUnavailable
              ? const Color(0xFF6B7280)
              : AppColors.primaryDark,
        ),
      ),
    );
  }
}
