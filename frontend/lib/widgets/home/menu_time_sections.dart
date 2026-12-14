import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart' as legacy_provider;

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/category_model.dart';
import '../../models/food_model.dart';
import '../../models/meal_time_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/meal_availability_provider.dart';
import 'food_card.dart';
import 'meal_menu_card.dart';

/// Always displays Breakfast, Lunch, and Dinner menu cards and their food items
/// using live Asia/Kolkata schedules managed via Riverpod.
class MenuTimeSections extends ConsumerStatefulWidget {
  const MenuTimeSections({
    super.key,
    required this.selectedFoodType,
    required this.sortAndFilterFoods,
    required this.onFoodTap,
  });

  final FoodType? selectedFoodType;
  final List<FoodModel> Function(List<FoodModel> source) sortAndFilterFoods;
  final void Function(FoodModel food) onFoodTap;

  @override
  ConsumerState<MenuTimeSections> createState() => _MenuTimeSectionsState();
}

class _MenuTimeSectionsState extends ConsumerState<MenuTimeSections> {
  final Map<String, GlobalKey> _dishListKeys = {};

  GlobalKey _keyForMeal(String id) {
    return _dishListKeys.putIfAbsent(id, GlobalKey.new);
  }

  void _scrollToMealDishes(String id) {
    final targetContext = _dishListKeys[id]?.currentContext;
    if (targetContext != null) {
      Scrollable.ensureVisible(
        targetContext,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeInOutCubic,
        alignment: 0.25,
      );
    }
  }

  String _resolveMenuImage(
    MealTimeSlot slot,
    List<FoodModel> mealFoods,
    List<CategoryModel> categories,
  ) {
    for (final food in mealFoods) {
      if (food.imageUrl.trim().isNotEmpty) {
        return food.imageUrl;
      }
    }
    final slotKey = slot.id.trim().toLowerCase();
    for (final category in categories) {
      if (MealTimeCatalog.mealTimeIdsForCategory(
            category.id,
          ).any((id) => id.trim().toLowerCase() == slotKey) &&
          category.imageUrl.trim().isNotEmpty) {
        return category.imageUrl;
      }
    }
    return '';
  }

  @override
  Widget build(BuildContext context) {
    final menuState = ref.watch(mealAvailabilityProvider);
    final sections = menuState.primaryMeals;

    return Padding(
      padding: const EdgeInsets.only(top: 22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
            child: Row(
              children: [
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Menu Schedules', style: AppTextStyles.h2),
                      SizedBox(height: 2),
                      Text(
                        'Breakfast, Lunch & Dinner • Live kitchen hours (IST)',
                        style: AppTextStyles.bodyMuted,
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                IconButton(
                  tooltip: 'Refresh menu schedules',
                  onPressed: menuState.isLoading
                      ? null
                      : () => ref
                            .read(mealAvailabilityProvider.notifier)
                            .refresh(),
                  icon: menuState.isLoading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AppColors.primary,
                          ),
                        )
                      : const Icon(
                          Icons.refresh_rounded,
                          color: AppColors.primary,
                        ),
                ),
              ],
            ),
          ),

          if (menuState.errorMessage != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.lg,
                8,
                AppDimensions.lg,
                4,
              ),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 9,
                ),
                decoration: BoxDecoration(
                  color: AppColors.primarySoft,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  border: Border.all(
                    color: AppColors.primary.withValues(alpha: 0.25),
                  ),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.wifi_off_rounded,
                      size: 16,
                      color: AppColors.primaryDark,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        menuState.errorMessage!,
                        style: AppTextStyles.caption.copyWith(
                          color: AppColors.primaryDark,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () => ref
                          .read(mealAvailabilityProvider.notifier)
                          .refresh(),
                      child: const Text(
                        'Retry',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

          if (menuState.isLoading && sections.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              ),
            )
          else ...[
            const SizedBox(height: 12),
            ...sections.map((slot) {
              final isOpen = slot.isOpenAt(menuState.currentTime);
              final unfilteredFoods = menuState.foodsForMeal(slot.id);
              final filteredFoods = widget.sortAndFilterFoods(
                menuState.foodsForMeal(
                  slot.id,
                  foodType: widget.selectedFoodType,
                ),
              );
              final heroImageUrl = _resolveMenuImage(
                slot,
                filteredFoods.isNotEmpty ? filteredFoods : unfilteredFoods,
                menuState.categories,
              );

              return _AlwaysVisibleMealSection(
                slot: slot,
                heroImageUrl: heroImageUrl,
                isOpen: isOpen,
                foods: filteredFoods,
                dishesKey: _keyForMeal(slot.id),
                onOrderNow: () => _scrollToMealDishes(slot.id),
                onFoodTap: widget.onFoodTap,
              );
            }),
          ],
        ],
      ),
    );
  }
}

class _AlwaysVisibleMealSection extends StatelessWidget {
  const _AlwaysVisibleMealSection({
    required this.slot,
    required this.heroImageUrl,
    required this.isOpen,
    required this.foods,
    required this.dishesKey,
    required this.onOrderNow,
    required this.onFoodTap,
  });

  final MealTimeSlot slot;
  final String heroImageUrl;
  final bool isOpen;
  final List<FoodModel> foods;
  final GlobalKey dishesKey;
  final VoidCallback onOrderNow;
  final void Function(FoodModel food) onFoodTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
            child: MealMenuCard(
              slot: slot,
              imageUrl: heroImageUrl,
              isAvailable: isOpen,
              dishCount: foods.length,
              onOrderNow: isOpen ? onOrderNow : null,
            ),
          ),
          const SizedBox(height: 10),
          Container(
            key: dishesKey,
            child: foods.isEmpty
                ? Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.lg,
                    ),
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.secondary,
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusMd,
                        ),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Text(
                        'No matching dishes in ${slot.name}.',
                        style: AppTextStyles.bodyMuted,
                      ),
                    ),
                  )
                : SizedBox(
                    height: 242,
                    child: ListView.separated(
                      scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppDimensions.lg,
                      ),
                      itemCount: foods.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 14),
                      itemBuilder: (context, index) {
                        final food = foods[index];
                        return legacy_provider.Selector<CartProvider, int>(
                          selector: (_, cart) => cart.getQuantityForFood(food.id),
                          builder: (context, quantity, _) {
                            final cart = legacy_provider.Provider.of<CartProvider>(
                              context,
                              listen: false,
                            );
                            return FoodCard(
                              food: food,
                              width: 218,
                              quantity: quantity,
                              isAvailable: isOpen,
                              unavailableBadgeLabel: 'Unavailable',
                              onTap: () => onFoodTap(food),
                              onAdd: isOpen
                                  ? () => cart.incrementFoodSimple(food)
                                  : () {},
                              onIncrement: isOpen
                                  ? () => cart.incrementFoodSimple(food)
                                  : () {},
                              onDecrement: isOpen
                                  ? () => cart.decrementFoodSimple(food)
                                  : () {},
                            );
                          },
                        );
                      },
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
