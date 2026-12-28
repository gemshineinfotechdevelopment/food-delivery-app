import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/cart/cart_item_card.dart';
import '../../widgets/cart/coupon_card.dart';
import '../../widgets/cart/order_summary.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/common/custom_empty_state.dart';

class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final TextEditingController _couponController = TextEditingController();

  @override
  void dispose() {
    _couponController.dispose();
    super.dispose();
  }

  void _applyCouponCode(String code, CartProvider cart) {
    final error = cart.applyCoupon(code);
    showAppSnackBar(
      context,
      error ?? 'Coupon ${code.toUpperCase()} applied!',
    );
    if (error == null) {
      _couponController.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartProvider>();
    final menu = context.watch<MenuProvider>();
    String? blockedCartReason;
    for (final item in cart.items) {
      final reason = menu.unavailableReasonForFood(item.food);
      if (reason != null) {
        blockedCartReason = '${item.food.name}: $reason';
        break;
      }
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        leading: context.canPop()
            ? IconButton(
                onPressed: () => context.pop(),
                icon: const Icon(Icons.arrow_back_rounded),
                tooltip: 'Back',
              )
            : null,
        title: Text('Your Cart (${cart.totalItemCount})'),
        actions: [
          if (cart.items.isNotEmpty)
            TextButton(
              onPressed: cart.clearCart,
              child: const Text(
                'Clear',
                style: TextStyle(
                  color: AppColors.primary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
        ],
      ),
      bottomNavigationBar: cart.items.isEmpty
          ? null
          : BottomActionBar(
              child: Row(
                children: [
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Total Payable', style: AppTextStyles.caption),
                      Text(
                        '₹${cart.totalAmount.toStringAsFixed(2)}',
                        style: AppTextStyles.h2.copyWith(
                          color: AppColors.primary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: CustomAppButton(
                      label: blockedCartReason == null
                          ? 'Proceed to Checkout'
                          : 'Unavailable Item in Cart',
                      icon: blockedCartReason == null
                          ? Icons.arrow_forward_rounded
                          : Icons.lock_clock_rounded,
                      onPressed: blockedCartReason == null
                          ? () => context.push('/checkout')
                          : null,
                    ),
                  ),
                ],
              ),
            ),
      body: cart.items.isEmpty
          ? CustomEmptyState(
              icon: Icons.shopping_bag_outlined,
              title: 'Your cart is empty',
              subtitle:
                  'Looks like you haven\'t added any dishes from SpiceCraft Kitchen yet.',
              actionLabel: 'Browse Menu',
              onAction: () => context.go('/'),
            )
          : CustomScrollView(
              slivers: [
                if (blockedCartReason != null)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(
                        AppDimensions.lg,
                        AppDimensions.lg,
                        AppDimensions.lg,
                        0,
                      ),
                      child: Container(
                        padding: const EdgeInsets.all(12),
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
                              size: 18,
                              color: AppColors.primary,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                blockedCartReason,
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
                    ),
                  ),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(
                    AppDimensions.lg,
                    AppDimensions.lg,
                    AppDimensions.lg,
                    12,
                  ),
                  sliver: SliverList.separated(
                    itemCount: cart.items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final item = cart.items[index];
                      return CartItemCard(
                        item: item,
                        onIncrement: () => cart.incrementItem(item.key),
                        onDecrement: () => cart.decrementItem(item.key),
                        onRemove: () => cart.removeItem(item.key),
                      );
                    },
                  ),
                ),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(
                    AppDimensions.lg,
                    8,
                    AppDimensions.lg,
                    AppDimensions.xl,
                  ),
                  sliver: SliverToBoxAdapter(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SurfaceCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Apply Coupon',
                                style: AppTextStyles.h3,
                              ),
                              const SizedBox(height: 10),
                              if (cart.appliedCoupon != null)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 10,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.successSoft,
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(
                                      color: AppColors.success.withValues(
                                        alpha: 0.35,
                                      ),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(
                                        Icons.check_circle_rounded,
                                        color: AppColors.success,
                                        size: 20,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          '${cart.appliedCoupon!.code} applied • Saved ₹${cart.discount.toStringAsFixed(0)}',
                                          style: AppTextStyles.title.copyWith(
                                            color: AppColors.success,
                                          ),
                                        ),
                                      ),
                                      TextButton(
                                        onPressed: cart.removeCoupon,
                                        child: const Text(
                                          'Remove',
                                          style: TextStyle(
                                            color: AppColors.nonVegRed,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                )
                              else
                                Row(
                                  children: [
                                    Expanded(
                                      child: TextField(
                                        controller: _couponController,
                                        textCapitalization:
                                            TextCapitalization.characters,
                                        decoration: InputDecoration(
                                          hintText: cart.availableCoupons.isNotEmpty
                                              ? 'Enter code (e.g. ${cart.availableCoupons.first.code})'
                                              : 'Enter coupon code',
                                          isDense: true,
                                          fillColor: AppColors.background,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    CustomAppButton(
                                      label: 'Apply',
                                      isFullWidth: false,
                                      height: 44,
                                      onPressed: () => _applyCouponCode(
                                        _couponController.text,
                                        cart,
                                      ),
                                    ),
                                  ],
                                ),
                            ],
                          ),
                        ),
                        if (cart.availableCoupons.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          SizedBox(
                            height: 162,
                            child: ListView.separated(
                              scrollDirection: Axis.horizontal,
                              itemCount: cart.availableCoupons.length,
                              separatorBuilder: (_, _) =>
                                  const SizedBox(width: 12),
                              itemBuilder: (context, index) {
                                final coupon = cart.availableCoupons[index];
                                return CouponCard(
                                  coupon: coupon,
                                  width: 232,
                                  isApplied:
                                      cart.appliedCoupon?.code == coupon.code,
                                  onApply: () =>
                                      _applyCouponCode(coupon.code, cart),
                                );
                              },
                            ),
                          ),
                        ],
                        const SizedBox(height: 16),
                        OrderSummary(
                          subtotal: cart.subtotal,
                          deliveryCharge: cart.deliveryCharge,
                          tax: cart.tax,
                          discount: cart.discount,
                          total: cart.totalAmount,
                          appliedCouponCode: cart.appliedCoupon?.code,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}
