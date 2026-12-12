import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/food_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/food/quantity_selector.dart';
import '../../widgets/food/veg_nonveg_indicator.dart';

class FoodDetailsScreen extends StatefulWidget {
  const FoodDetailsScreen({super.key, required this.food});

  final FoodModel food;

  @override
  State<FoodDetailsScreen> createState() => _FoodDetailsScreenState();
}

class _FoodDetailsScreenState extends State<FoodDetailsScreen> {
  int _quantity = 1;
  late FoodCustomizationOption _selectedPortion;
  final Set<String> _selectedAddOnIds = {};

  @override
  void initState() {
    super.initState();
    _selectedPortion = widget.food.portionOptions.first;
  }

  double get _addOnsExtra {
    double total = 0;
    for (final opt in widget.food.addOnOptions) {
      if (_selectedAddOnIds.contains(opt.id)) {
        total += opt.extraPrice;
      }
    }
    return total;
  }

  double get _unitPrice =>
      widget.food.price + _selectedPortion.extraPrice + _addOnsExtra;

  double get _totalPrice => _unitPrice * _quantity;

  void _addToCart() {
    final food = widget.food;
    final selectedAddOnLabels = food.addOnOptions
        .where((opt) => _selectedAddOnIds.contains(opt.id))
        .map((opt) => opt.label)
        .toList();

    context.read<CartProvider>().addItem(
          food,
          quantity: _quantity,
          selectedPortion: _selectedPortion.label,
          portionExtraPrice: _selectedPortion.extraPrice,
          selectedAddOns: selectedAddOnLabels,
          addOnsExtraPrice: _addOnsExtra,
        );

    showAppSnackBar(
      context,
      '${food.name} added to cart',
      action: SnackBarAction(
        label: 'View Cart',
        textColor: AppColors.primary,
        onPressed: () => context.push('/cart'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final food = widget.food;
    final unavailableReason =
        context.watch<MenuProvider>().unavailableReasonForFood(food);
    final isOrderable = unavailableReason == null;
    final imageHeight = (MediaQuery.sizeOf(context).height * 0.28).clamp(
      220.0,
      250.0,
    );

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => context.pop(),
          icon: const Icon(Icons.arrow_back_rounded),
          tooltip: 'Back',
        ),
        title: Text(
          food.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: AppColors.primarySoft,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.schedule_rounded,
                      size: 14,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      food.prepTime,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primaryDark,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
      bottomNavigationBar: BottomActionBar(
        child: Row(
          children: [
            QuantitySelector(
              quantity: _quantity,
              outlined: true,
              onIncrement: () => setState(() => _quantity++),
              onDecrement: () {
                if (_quantity > 1) {
                  setState(() => _quantity--);
                }
              },
            ),
            const SizedBox(width: 14),
            Expanded(
              child: CustomAppButton(
                label: isOrderable
                    ? 'Add to Cart • ₹${_totalPrice.toInt()}'
                    : 'Currently Unavailable',
                icon: isOrderable
                    ? Icons.shopping_bag_outlined
                    : Icons.lock_clock_rounded,
                onPressed: isOrderable ? _addToCart : null,
              ),
            ),
          ],
        ),
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Bounded Food Image below AppBar with rounded bottom corners
            ClipRRect(
              borderRadius: const BorderRadius.vertical(
                bottom: Radius.circular(24),
              ),
              child: SizedBox(
                height: imageHeight,
                width: double.infinity,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    FoodImageWidget(
                      imageUrl: food.imageUrl,
                      fit: BoxFit.cover,
                      cacheWidth: 900,
                    ),
                    if (food.badge != null)
                      Positioned(
                        left: 16,
                        bottom: 14,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.textDark.withValues(alpha: 0.85),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            food.badge!,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(AppDimensions.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      VegNonVegIndicator(isVeg: food.isVeg, showLabel: true),
                      RatingWidget(
                        rating: food.rating,
                        ratingCount: food.ratingCount,
                        compact: false,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(food.name, style: AppTextStyles.h1),
                  const SizedBox(height: 8),
                  PriceWidget(
                    price: food.price,
                    originalPrice: food.originalPrice,
                    fontSize: 20,
                  ),
                  const SizedBox(height: 12),
                  if (unavailableReason != null) ...[
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.primarySoft,
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusMd,
                        ),
                        border: Border.all(
                          color: AppColors.primary.withValues(alpha: 0.35),
                        ),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.schedule_rounded,
                            size: 16,
                            color: AppColors.primary,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              unavailableReason,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.primaryDark,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  Text(food.description, style: AppTextStyles.body),
                  const SizedBox(height: 22),

                  // Portion Customization
                  SurfaceCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Choose Portion Size',
                          style: AppTextStyles.h3,
                        ),
                        const SizedBox(height: 10),
                        ...food.portionOptions.map((option) {
                          final selected = option.id == _selectedPortion.id;
                          return InkWell(
                            onTap: () {
                              if (selected) return;
                              setState(() => _selectedPortion = option);
                            },
                            borderRadius: BorderRadius.circular(10),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              child: Row(
                                children: [
                                  Icon(
                                    selected
                                        ? Icons.radio_button_checked_rounded
                                        : Icons.radio_button_off_rounded,
                                    color: selected
                                        ? AppColors.primary
                                        : AppColors.textMuted,
                                    size: 20,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      option.label,
                                      style: AppTextStyles.title,
                                    ),
                                  ),
                                  Text(
                                    option.extraPrice == 0
                                        ? 'Included'
                                        : '+₹${option.extraPrice.toInt()}',
                                    style: AppTextStyles.bodyMuted,
                                  ),
                                ],
                              ),
                            ),
                          );
                        }),
                      ],
                    ),
                  ),

                  const SizedBox(height: 14),

                  // Optional Add-Ons
                  if (food.addOnOptions.isNotEmpty)
                    Material(
                      color: AppColors.secondary,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusLg,
                        ),
                        side: const BorderSide(color: AppColors.border),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Add Extra Toppings / Sides',
                              style: AppTextStyles.h3,
                            ),
                            const SizedBox(height: 8),
                            ...food.addOnOptions.map((option) {
                              final checked =
                                  _selectedAddOnIds.contains(option.id);
                              return CheckboxListTile(
                                value: checked,
                                contentPadding: EdgeInsets.zero,
                                activeColor: AppColors.primary,
                                controlAffinity: ListTileControlAffinity.leading,
                                title: Text(
                                  option.label,
                                  style: AppTextStyles.title,
                                ),
                                secondary: Text(
                                  '+₹${option.extraPrice.toInt()}',
                                  style: AppTextStyles.bodyMuted,
                                ),
                                onChanged: (value) {
                                  setState(() {
                                    if (value == true) {
                                      _selectedAddOnIds.add(option.id);
                                    } else {
                                      _selectedAddOnIds.remove(option.id);
                                    }
                                  });
                                },
                              );
                            }),
                          ],
                        ),
                      ),
                    ),
                  const SizedBox(height: 24),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
