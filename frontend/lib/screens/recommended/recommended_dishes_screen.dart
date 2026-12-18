import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../models/category_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/common/dish_skeleton.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/recommended_dishes_grid.dart';
import '../../widgets/home/two_column_dish_rows.dart';

/// Dedicated screen displaying all active Admin-managed recommended dishes.
class RecommendedDishesScreen extends StatefulWidget {
  const RecommendedDishesScreen({super.key, this.initialFoodType});

  final FoodType? initialFoodType;

  @override
  State<RecommendedDishesScreen> createState() =>
      _RecommendedDishesScreenState();
}

class _RecommendedDishesScreenState extends State<RecommendedDishesScreen> {
  FoodType? _selectedFoodType;

  @override
  void initState() {
    super.initState();
    _selectedFoodType = widget.initialFoodType;
  }

  @override
  Widget build(BuildContext context) {
    final menu = context.watch<MenuProvider>();
    final isInitialLoading = menu.isLoading && !menu.hasLoadedOnce;
    final allRecommended = menu.activeRecommendedDishes;
    final filtered = _selectedFoodType == null
        ? allRecommended
        : allRecommended
            .where((food) => food.foodType == _selectedFoodType)
            .toList(growable: false);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => context.pop(),
          icon: const Icon(Icons.arrow_back_rounded),
          tooltip: 'Back',
        ),
        title: Text('Recommended Dishes (${filtered.length})'),
      ),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: () => menu.refreshMenu(),
        child: ListView(
          padding: const EdgeInsets.all(AppDimensions.lg),
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          children: [
            DietarySelectorBar(
              selectedFoodType: _selectedFoodType,
              onFoodTypeTap: (nextType) {
                setState(() => _selectedFoodType = nextType);
              },
            ),
            const SizedBox(height: 16),
            if (isInitialLoading)
              TwoColumnDishRows(
                itemCount: 6,
                itemBuilder: (_) => const DishGridCardSkeleton(),
              )
            else if (filtered.isEmpty)
              CustomEmptyState(
                icon: Icons.restaurant_menu_rounded,
                title: 'No Recommended Dishes Found',
                subtitle:
                    'No dishes match your selected diet filter right now. Check back soon or try All.',
              )
            else
              TwoColumnDishRows(
                itemCount: filtered.length,
                itemBuilder: (index) {
                  final food = filtered[index];
                  final isAvailable = menu.isFoodAvailable(food);
                  return Selector<CartProvider, int>(
                    selector: (_, cart) => cart.getQuantityForFood(food.id),
                    builder: (context, quantity, _) {
                      final cart = context.read<CartProvider>();
                      return RecommendedDishCard(
                        food: food,
                        quantity: quantity,
                        isAvailable: isAvailable,
                        onTap: () =>
                            context.push('/food/${food.id}', extra: food),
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
          ],
        ),
      ),
    );
  }
}
