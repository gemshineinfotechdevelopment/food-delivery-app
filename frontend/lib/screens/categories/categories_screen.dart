import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/category_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/cart/cart_item_card.dart';
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/common/dish_skeleton.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/food_card.dart';

class CategoriesScreen extends StatefulWidget {
  const CategoriesScreen({
    super.key,
    this.initialFoodType,
    this.initialCategory,
    this.showBackButton = false,
  });

  final FoodType? initialFoodType;
  final String? initialCategory;
  final bool showBackButton;

  @override
  State<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends State<CategoriesScreen> {
  FoodType? _selectedFoodType;
  late String _selectedCategory;

  @override
  void initState() {
    super.initState();
    _selectedFoodType = widget.initialFoodType;
    _selectedCategory = _resolveCategory(widget.initialCategory);
  }

  @override
  void didUpdateWidget(covariant CategoriesScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialFoodType != oldWidget.initialFoodType ||
        widget.initialCategory != oldWidget.initialCategory) {
      _selectedFoodType = widget.initialFoodType;
      _selectedCategory = _resolveCategory(widget.initialCategory);
    }
  }

  String _resolveCategory(String? candidate) {
    if (candidate == null || candidate.trim().isEmpty || candidate == 'All') {
      return 'All';
    }
    final trimmed = candidate.trim();
    final matched = context.read<MenuProvider>().findCategoryByNameOrId(
      trimmed,
    );
    return matched?.name ?? trimmed;
  }

  void _selectFoodType(FoodType? foodType) {
    if (_selectedFoodType == foodType) return;
    setState(() => _selectedFoodType = foodType);
  }

  void _selectCategory(String category) {
    if (_selectedCategory == category) return;
    setState(() => _selectedCategory = category);
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final menu = context.watch<MenuProvider>();
    final isInitialLoading = menu.isLoading && !menu.hasLoadedOnce;
    final categories = menu.categories;
    final filteredFoods = menu.filterFoods(
      foodType: _selectedFoodType,
      category: _selectedCategory,
      includeClosed: true,
    );

    final canPop = widget.showBackButton || context.canPop();
    final typeLabel = _selectedFoodType?.label ?? 'All';
    final heading = _selectedCategory == 'All'
        ? '$typeLabel Products (${filteredFoods.length})'
        : '$_selectedCategory • $typeLabel (${filteredFoods.length})';

    return Scaffold(
      backgroundColor: AppColors.background,
      bottomNavigationBar: const FloatingCartBar(),
      appBar: AppBar(
        leading: canPop
            ? IconButton(
                onPressed: () => context.pop(),
                icon: const Icon(Icons.arrow_back_rounded),
                tooltip: 'Back',
              )
            : null,
        title: const Text('Menu Categories'),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            color: AppColors.secondary,
            padding: const EdgeInsets.only(top: 10, bottom: 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DietarySelectorBar(
                  selectedFoodType: _selectedFoodType,
                  onFoodTypeTap: _selectFoodType,
                ),
                const SizedBox(height: 12),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Text('Categories', style: AppTextStyles.title),
                ),
                const SizedBox(height: 8),
                SizedBox(
                  height: 94,
                  child: ListView.separated(
                    scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.lg,
                    ),
                    itemCount: categories.length + 1,
                    separatorBuilder: (_, _) => const SizedBox(width: 12),
                    itemBuilder: (context, index) {
                      if (index == 0) {
                        return AllCategoryCard(
                          label: 'All Items',
                          isSelected: _selectedCategory == 'All',
                          onTap: () => _selectCategory('All'),
                        );
                      }

                      final category = categories[index - 1];
                      return CategoryCard(
                        category: category,
                        isSelected: _selectedCategory == category.name,
                        onTap: () => _selectCategory(category.name),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
            child: Text(heading, style: AppTextStyles.h2),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
            child: Text(
              menu.servingSummary,
              style: AppTextStyles.caption.copyWith(
                color: AppColors.primary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          Expanded(
            child: isInitialLoading
                ? ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: 5,
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (_, _) =>
                        const DishHorizontalCardSkeleton(width: double.infinity),
                  )
                : filteredFoods.isEmpty
                ? CustomEmptyState(
                    icon: Icons.no_meals_rounded,
                    title: 'No $typeLabel items in $_selectedCategory right now',
                    subtitle:
                        '${menu.servingSummary}. Dishes outside current meal hours are hidden.',
                    actionLabel: 'Show All Products',
                    onAction: () {
                      setState(() {
                        _selectedFoodType = null;
                        _selectedCategory = 'All';
                      });
                    },
                  )
                : ListView.separated(
                    scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: filteredFoods.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final food = filteredFoods[index];
                      final isAvailable = menu.isFoodAvailable(food);
                      final unavailableReason =
                          menu.unavailableReasonForFood(food);
                      return Selector<CartProvider, int>(
                        selector: (_, cart) => cart.getQuantityForFood(food.id),
                        builder: (context, quantity, _) {
                          final cart = context.read<CartProvider>();
                          return BestSellerCard(
                            food: food,
                            width: double.infinity,
                            quantity: quantity,
                            isAvailable: isAvailable,
                            unavailableReason: unavailableReason,
                            onTap: () =>
                                context.push('/food/${food.id}', extra: food),
                            onAdd: isAvailable
                                ? () => cart.incrementFoodSimple(food)
                                : () {},
                            onIncrement: isAvailable
                                ? () => cart.incrementFoodSimple(food)
                                : () {},
                            onDecrement: isAvailable
                                ? () => cart.decrementFoodSimple(food)
                                : () {},
                          );
                        },
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
