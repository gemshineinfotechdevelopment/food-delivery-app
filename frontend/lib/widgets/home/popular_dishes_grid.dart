import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/food_model.dart';
import '../common/custom_app_button.dart';
import 'food_list_section.dart';
import 'two_column_dish_rows.dart';

/// Displays up to 4 Admin-managed active popular dishes in a responsive 2-column grid.
class PopularDishesGrid extends StatelessWidget {
  const PopularDishesGrid({
    super.key,
    required this.dishes,
    required this.isLoading,
    required this.onDishTap,
    this.onExploreTap,
  });

  final List<FoodModel> dishes;
  final bool isLoading;
  final void Function(FoodModel food) onDishTap;
  final VoidCallback? onExploreTap;

  @override
  Widget build(BuildContext context) {
    final visibleDishes = dishes
        .where((f) => f.imageUrl.trim().isNotEmpty)
        .take(4)
        .toList(growable: false);

    if (!isLoading && visibleDishes.isEmpty) {
      return const SizedBox.shrink();
    }

    return FoodListSection(
      title: 'Popular Dishes',
      subtitle: 'Most loved dishes from our kitchen',
      actionLabel: 'Explore',
      onActionTap: onExploreTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
        child: isLoading && visibleDishes.isEmpty
            ? TwoColumnDishRows(
                itemCount: 4,
                itemBuilder: (_) => const _PopularDishLoadingTile(),
              )
            : TwoColumnDishRows(
                itemCount: visibleDishes.length,
                itemBuilder: (index) {
                  final food = visibleDishes[index];
                  return PopularDishCard(
                    food: food,
                    onTap: () => onDishTap(food),
                  );
                },
              ),
      ),
    );
  }
}

/// Clean card displaying dish image with rounded corners, dish name, and price.
class PopularDishCard extends StatelessWidget {
  const PopularDishCard({
    super.key,
    required this.food,
    required this.onTap,
  });

  final FoodModel food;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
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
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                child: AspectRatio(
                  aspectRatio: 1.32,
                  child: FoodImageWidget(
                    imageUrl: food.imageUrl,
                    cacheWidth: 480,
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    food.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.title.copyWith(fontSize: 13.5),
                  ),
                  const SizedBox(height: 6),
                  PriceWidget(
                    price: food.price,
                    originalPrice: food.originalPrice,
                    fontSize: 14.5,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PopularDishLoadingTile extends StatelessWidget {
  const _PopularDishLoadingTile();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(color: AppColors.border),
      ),
      padding: const EdgeInsets.all(8),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            child: AspectRatio(
              aspectRatio: 1.32,
              child: Container(color: AppColors.divider),
            ),
          ),
          const SizedBox(height: 10),
          Container(
            height: 12,
            width: 90,
            decoration: BoxDecoration(
              color: AppColors.divider,
              borderRadius: BorderRadius.circular(6),
            ),
          ),
          const SizedBox(height: 6),
          Container(
            height: 12,
            width: 52,
            decoration: BoxDecoration(
              color: AppColors.divider,
              borderRadius: BorderRadius.circular(6),
            ),
          ),
        ],
      ),
    );
  }
}
