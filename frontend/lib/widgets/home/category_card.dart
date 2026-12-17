import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/category_model.dart';
import '../common/custom_app_button.dart';
import '../food/veg_nonveg_indicator.dart';

/// Reusable product-level filter bar with All, Veg (green), and Non-Veg (red) options.
class DietarySelectorBar extends StatelessWidget {
  const DietarySelectorBar({
    super.key,
    required this.selectedFoodType,
    required this.onFoodTypeTap,
    this.padding = const EdgeInsets.symmetric(horizontal: 16),
  });

  final FoodType? selectedFoodType;
  final ValueChanged<FoodType?> onFoodTypeTap;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: padding,
      child: Row(
        children: [
          Expanded(
            child: _FoodTypeFilterPill(
              label: 'All',
              isSelected: selectedFoodType == null,
              activeColor: AppColors.primary,
              activeSoftColor: AppColors.primarySoft,
              leading: Icon(
                Icons.restaurant_menu_rounded,
                size: 15,
                color: selectedFoodType == null
                    ? AppColors.primary
                    : AppColors.textMuted,
              ),
              onTap: () => onFoodTypeTap(null),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: _FoodTypeFilterPill(
              label: 'Veg',
              isSelected: selectedFoodType == FoodType.veg,
              activeColor: AppColors.success,
              activeSoftColor: AppColors.successSoft,
              leading: const VegNonVegIndicator(isVeg: true, size: 15),
              onTap: () => onFoodTypeTap(FoodType.veg),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: _FoodTypeFilterPill(
              label: 'Non-Veg',
              isSelected: selectedFoodType == FoodType.nonVeg,
              activeColor: AppColors.nonVegRed,
              activeSoftColor: AppColors.primarySoft,
              leading: const VegNonVegIndicator(isVeg: false, size: 15),
              onTap: () => onFoodTypeTap(FoodType.nonVeg),
            ),
          ),
        ],
      ),
    );
  }
}

class _FoodTypeFilterPill extends StatelessWidget {
  const _FoodTypeFilterPill({
    required this.label,
    required this.isSelected,
    required this.activeColor,
    required this.activeSoftColor,
    required this.leading,
    required this.onTap,
  });

  final String label;
  final bool isSelected;
  final Color activeColor;
  final Color activeSoftColor;
  final Widget leading;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: isSelected ? activeSoftColor : AppColors.secondary,
      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            border: Border.all(
              color: isSelected ? activeColor : AppColors.border,
              width: isSelected ? 1.5 : 1,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              leading,
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.title.copyWith(
                    fontSize: 13,
                    color: isSelected ? activeColor : AppColors.textDark,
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

/// Single independent food category card with circular photo and label.
class CategoryCard extends StatelessWidget {
  const CategoryCard({
    super.key,
    required this.category,
    required this.isSelected,
    required this.onTap,
  });

  final CategoryModel category;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
        width: 84,
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.primarySoft : AppColors.secondary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(
            color: isSelected ? AppColors.primary : AppColors.border,
            width: isSelected ? 1.5 : 1,
          ),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                    color: AppColors.primary.withValues(alpha: 0.16),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ]
              : null,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: isSelected ? AppColors.primary : Colors.white,
                  width: 2,
                ),
              ),
              child: ClipOval(
                child: FoodImageWidget(
                  imageUrl: category.imageUrl,
                  fallbackIcon: category.icon,
                  cacheWidth: 200,
                ),
              ),
            ),
            const SizedBox(height: 5),
            Text(
              category.name,
              maxLines: 1,
              textAlign: TextAlign.center,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                height: 1.15,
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

/// "All" category pill card used in CategoriesScreen.
class AllCategoryCard extends StatelessWidget {
  const AllCategoryCard({
    super.key,
    required this.isSelected,
    required this.onTap,
    this.label = 'All',
  });

  final bool isSelected;
  final VoidCallback onTap;
  final String label;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        width: 84,
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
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
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                color: AppColors.background,
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.restaurant_menu_rounded,
                color: isSelected ? AppColors.primary : AppColors.textDark,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              label,
              maxLines: 2,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 11.5,
                height: 1.15,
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

/// Home Food Categories section with product-level All / Veg / Non-Veg filter bar.
class CategoryList extends StatelessWidget {
  const CategoryList({
    super.key,
    required this.categories,
    this.selectedFoodType,
    this.onFoodTypeTap,
    this.selectedCategory,
    required this.onCategoryTap,
    this.onSeeAllTap,
  });

  final List<CategoryModel> categories;
  final FoodType? selectedFoodType;
  final ValueChanged<FoodType?>? onFoodTypeTap;
  final String? selectedCategory;
  final ValueChanged<CategoryModel> onCategoryTap;
  final VoidCallback? onSeeAllTap;

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  'Food Categories',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.h2,
                ),
              ),
              if (onSeeAllTap != null)
                InkWell(
                  onTap: onSeeAllTap,
                  borderRadius: BorderRadius.circular(8),
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 4, vertical: 4),
                    child: Text(
                      'See All',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        if (onFoodTypeTap != null) ...[
          DietarySelectorBar(
            selectedFoodType: selectedFoodType,
            onFoodTypeTap: onFoodTypeTap!,
          ),
          const SizedBox(height: 12),
        ],
        SizedBox(
          height: 94,
          child: ListView.separated(
            scrollCacheExtent: const ScrollCacheExtent.pixels(0),
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: categories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (context, index) {
              final category = categories[index];
              return CategoryCard(
                category: category,
                isSelected: selectedCategory == category.name,
                onTap: () => onCategoryTap(category),
              );
            },
          ),
        ),
      ],
    );
  }
}
