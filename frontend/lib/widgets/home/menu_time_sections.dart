import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/category_model.dart';
import '../../models/food_model.dart';
import '../../models/meal_time_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import 'food_card.dart';

/// Displays configured menu windows (Breakfast, Lunch, Dinner, etc.)
/// with live green OPEN / grey UNAVAILABLE badges and menu items.
class MenuTimeSections extends StatefulWidget {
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
  State<MenuTimeSections> createState() => _MenuTimeSectionsState();
}

class _MenuTimeSectionsState extends State<MenuTimeSections> {
  final Set<String> _toggledIds = {};

  void _toggleExpanded(String slotId) {
    setState(() {
      if (_toggledIds.contains(slotId)) {
        _toggledIds.remove(slotId);
      } else {
        _toggledIds.add(slotId);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final menu = context.watch<MenuProvider>();
    final now = menu.currentTime;
    final sections = menu.menuSections;

    if (sections.isEmpty) {
      return const SizedBox.shrink();
    }

    return Padding(
      padding: const EdgeInsets.only(top: 22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: AppDimensions.lg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Menu Schedules', style: AppTextStyles.h2),
                SizedBox(height: 2),
                Text(
                  'Automatic availability based on current kitchen hours',
                  style: AppTextStyles.bodyMuted,
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          ...sections.map((slot) {
            final isOpen = slot.isOpenAt(now);
            final isExpanded = isOpen
                ? !_toggledIds.contains(slot.id)
                : _toggledIds.contains(slot.id);
            final rawFoods = menu.foodsForMealTime(
              slot.id,
              foodType: widget.selectedFoodType,
            );
            final foods = widget.sortAndFilterFoods(rawFoods);
            return _MenuSlotSection(
              slot: slot,
              isOpen: isOpen,
              isExpanded: isExpanded,
              onToggleExpand: () => _toggleExpanded(slot.id),
              foods: foods,
              onFoodTap: widget.onFoodTap,
            );
          }),
        ],
      ),
    );
  }
}

class _MenuSlotSection extends StatelessWidget {
  const _MenuSlotSection({
    required this.slot,
    required this.isOpen,
    required this.isExpanded,
    required this.onToggleExpand,
    required this.foods,
    required this.onFoodTap,
  });

  final MealTimeSlot slot;
  final bool isOpen;
  final bool isExpanded;
  final VoidCallback onToggleExpand;
  final List<FoodModel> foods;
  final void Function(FoodModel food) onFoodTap;

  @override
  Widget build(BuildContext context) {
    final nextHint = !slot.isActive || slot.manualOverride == 'disabled'
        ? 'Currently disabled by admin'
        : 'Opens at ${slot.openTimeLabel}';

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
            child: InkWell(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              onTap: onToggleExpand,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 11,
                ),
                decoration: BoxDecoration(
                  color: AppColors.secondary,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  border: Border.all(
                    color: isOpen
                        ? AppColors.success.withValues(alpha: 0.35)
                        : AppColors.border,
                  ),
                ),
                child: Row(
                  children: [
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
                              _MenuStatusBadge(isOpen: isOpen),
                            ],
                          ),
                          const SizedBox(height: 3),
                          Text(
                            isOpen
                                ? '${slot.formattedWindow} • Ordering active'
                                : '${slot.formattedWindow} • $nextHint',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTextStyles.caption.copyWith(
                              color: isOpen
                                  ? AppColors.success
                                  : AppColors.textMuted,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Icon(
                      isExpanded
                          ? Icons.keyboard_arrow_up_rounded
                          : Icons.keyboard_arrow_down_rounded,
                      color: AppColors.textMuted,
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (isExpanded) ...[
            const SizedBox(height: 10),
            if (foods.isEmpty)
              Padding(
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
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Text(
                    'No matching dishes in ${slot.name}.',
                    style: AppTextStyles.bodyMuted,
                  ),
                ),
              )
            else
              SizedBox(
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
                    return Selector<CartProvider, int>(
                      selector: (_, cart) => cart.getQuantityForFood(food.id),
                      builder: (context, quantity, _) {
                        final cart = context.read<CartProvider>();
                        return Opacity(
                          opacity: isOpen ? 1.0 : 0.78,
                          child: FoodCard(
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
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _MenuStatusBadge extends StatelessWidget {
  const _MenuStatusBadge({required this.isOpen});

  final bool isOpen;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: isOpen ? AppColors.successSoft : const Color(0xFFF3F4F6),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isOpen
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
              color: isOpen ? AppColors.success : const Color(0xFF9CA3AF),
            ),
          ),
          const SizedBox(width: 5),
          Text(
            isOpen ? 'OPEN' : 'UNAVAILABLE',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.3,
              color: isOpen ? AppColors.success : const Color(0xFF4B5563),
            ),
          ),
        ],
      ),
    );
  }
}
