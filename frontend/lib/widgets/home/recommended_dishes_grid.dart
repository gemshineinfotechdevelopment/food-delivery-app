import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/food_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../common/custom_app_button.dart';
import '../food/quantity_selector.dart';
import '../food/veg_nonveg_indicator.dart';
import 'food_list_section.dart';
import 'two_column_dish_rows.dart';

/// Displays up to 10 Admin-selected recommended dishes in a 2-column grid.
class RecommendedDishesGrid extends StatelessWidget {
  const RecommendedDishesGrid({
    super.key,
    required this.dishes,
    required this.isLoading,
    required this.onDishTap,
    this.onSeeAllTap,
  });

  final List<FoodModel> dishes;
  final bool isLoading;
  final void Function(FoodModel food) onDishTap;
  final VoidCallback? onSeeAllTap;

  @override
  Widget build(BuildContext context) {
    final visibleDishes = dishes.take(10).toList(growable: false);

    if (!isLoading && visibleDishes.isEmpty) {
      return const SizedBox.shrink();
    }

    final menu = context.watch<MenuProvider>();

    return FoodListSection(
      title: 'Recommended Dishes',
      subtitle: 'Handpicked favorites curated by our kitchen',
      actionLabel: 'See All',
      onActionTap: onSeeAllTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
        child: isLoading && visibleDishes.isEmpty
            ? TwoColumnDishRows(
                itemCount: 6,
                itemBuilder: (_) => const _RecommendedLoadingTile(),
              )
            : TwoColumnDishRows(
                itemCount: visibleDishes.length,
                itemBuilder: (index) {
                  final food = visibleDishes[index];
                  final isAvailable = menu.isFoodAvailable(food);
                  return Selector<CartProvider, int>(
                    selector: (_, cart) => cart.getQuantityForFood(food.id),
                    builder: (context, quantity, _) {
                      final cart = context.read<CartProvider>();
                      return RecommendedDishCard(
                        food: food,
                        quantity: quantity,
                        isAvailable: isAvailable,
                        onTap: () => onDishTap(food),
                        onAdd: isAvailable
                            ? () => cart.incrementFoodSimple(food)
                            : null,
                        onIncrement: isAvailable
                            ? () => cart.incrementFoodSimple(food)
                            : null,
                        onDecrement: isAvailable
                            ? () => cart.decrementFoodSimple(food)
                            : null,
                      );
                    },
                  );
                },
              ),
      ),
    );
  }
}

/// Clean card displaying image, veg/non-veg indicator, dish name, price, and Add to Cart.
class RecommendedDishCard extends StatelessWidget {
  const RecommendedDishCard({
    super.key,
    required this.food,
    required this.quantity,
    required this.onTap,
    this.isAvailable = true,
    this.onAdd,
    this.onIncrement,
    this.onDecrement,
  });

  final FoodModel food;
  final int quantity;
  final VoidCallback onTap;
  final bool isAvailable;
  final VoidCallback? onAdd;
  final VoidCallback? onIncrement;
  final VoidCallback? onDecrement;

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
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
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
                Positioned(
                  top: 14,
                  left: 14,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: AppColors.secondary.withValues(alpha: 0.94),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: VegNonVegIndicator(isVeg: food.isVeg, size: 13),
                  ),
                ),
              ],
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
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Flexible(
                        child: PriceWidget(
                          price: food.price,
                          originalPrice: food.originalPrice,
                          fontSize: 14.5,
                        ),
                      ),
                      const SizedBox(width: 6),
                      if (isAvailable)
                        AddToCartButton(
                          quantity: quantity,
                          onAdd: onAdd ?? () {},
                          onIncrement: onIncrement ?? () {},
                          onDecrement: onDecrement ?? () {},
                          compact: true,
                        )
                      else
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF3F4F6),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: const Color(0xFFD1D5DB),
                            ),
                          ),
                          child: const Text(
                            'Unavailable',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF6B7280),
                            ),
                          ),
                        ),
                    ],
                  ),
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

class _RecommendedLoadingTile extends StatelessWidget {
  const _RecommendedLoadingTile();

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
            width: 96,
            decoration: BoxDecoration(
              color: AppColors.divider,
              borderRadius: BorderRadius.circular(6),
            ),
          ),
          const SizedBox(height: 8),
          Container(
            height: 14,
            width: 58,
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
