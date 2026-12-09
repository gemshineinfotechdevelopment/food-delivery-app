import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_category_data.dart';
import '../../data/dummy_food_data.dart';
import '../../providers/cart_provider.dart';
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/food_card.dart';

class CategoriesScreen extends StatefulWidget {
  const CategoriesScreen({super.key, this.initialCategory});

  final String? initialCategory;

  @override
  State<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends State<CategoriesScreen> {
  late String _selectedCategory;
  bool _vegOnly = false;

  @override
  void initState() {
    super.initState();
    _selectedCategory = widget.initialCategory ?? 'All';
  }

  @override
  void didUpdateWidget(covariant CategoriesScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialCategory != null &&
        widget.initialCategory != oldWidget.initialCategory) {
      _selectedCategory = widget.initialCategory!;
    }
  }

  void _selectCategory(String category) {
    if (_selectedCategory == category) return;
    setState(() => _selectedCategory = category);
  }

  @override
  Widget build(BuildContext context) {
    const categories = DummyCategoryData.categories;
    final filteredFoods = DummyFoodData.filterByCategory(
      category: _selectedCategory,
      vegOnly: _vegOnly,
    );

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Menu Categories'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: FilterChip(
              label: const Text('Veg Only'),
              selected: _vegOnly,
              onSelected: (value) => setState(() => _vegOnly = value),
              selectedColor: AppColors.successSoft,
              checkmarkColor: AppColors.success,
              labelStyle: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: _vegOnly ? AppColors.success : AppColors.textDark,
              ),
              side: BorderSide(
                color: _vegOnly ? AppColors.success : AppColors.border,
              ),
            ),
          ),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            color: AppColors.secondary,
            padding: const EdgeInsets.symmetric(vertical: 14),
            child: SizedBox(
              height: 112,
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
                    return _AllCategoryCard(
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
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
            child: Text(
              '$_selectedCategory Dishes (${filteredFoods.length})',
              style: AppTextStyles.h2,
            ),
          ),
          Expanded(
            child: filteredFoods.isEmpty
                ? CustomEmptyState(
                    icon: Icons.no_meals_rounded,
                    title: 'No dishes found',
                    subtitle:
                        'Try switching off the Veg Only filter or pick another category.',
                    actionLabel: 'Show All Dishes',
                    onAction: () => setState(() {
                      _selectedCategory = 'All';
                      _vegOnly = false;
                    }),
                  )
                : ListView.separated(
                    scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: filteredFoods.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final food = filteredFoods[index];
                      return Selector<CartProvider, int>(
                        selector: (_, cart) => cart.getQuantityForFood(food.id),
                        builder: (context, quantity, _) {
                          final cart = context.read<CartProvider>();
                          return BestSellerCard(
                            food: food,
                            width: double.infinity,
                            quantity: quantity,
                            onTap: () =>
                                context.push('/food/${food.id}', extra: food),
                            onAdd: () => cart.incrementFoodSimple(food),
                            onIncrement: () => cart.incrementFoodSimple(food),
                            onDecrement: () => cart.decrementFoodSimple(food),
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

class _AllCategoryCard extends StatelessWidget {
  const _AllCategoryCard({
    required this.isSelected,
    required this.onTap,
  });

  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        width: 84,
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.primarySoft : AppColors.secondary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(
            color: isSelected ? AppColors.primary : AppColors.border,
            width: isSelected ? 1.5 : 1,
          ),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: const BoxDecoration(
                color: AppColors.background,
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.restaurant_menu_rounded,
                color: isSelected ? AppColors.primary : AppColors.textDark,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'All',
              style: TextStyle(
                fontSize: 12,
                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                color: isSelected ? AppColors.primary : AppColors.textDark,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
