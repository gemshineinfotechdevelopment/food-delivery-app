import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_category_data.dart';
import '../../data/dummy_food_data.dart';
import '../../models/address_model.dart';
import '../../providers/cart_provider.dart';
import '../../widgets/cart/coupon_card.dart';
import '../../widgets/checkout/address_card.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/common/custom_search_bar.dart';
import '../../widgets/home/app_header.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/food_card.dart';
import '../../widgets/home/food_list_section.dart';
import '../../widgets/home/promo_banner.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final GlobalKey _popularSectionKey = GlobalKey();
  final ScrollController _scrollController = ScrollController();
  bool _isScrolled = false;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_handleScroll);
  }

  @override
  void dispose() {
    _scrollController
      ..removeListener(_handleScroll)
      ..dispose();
    super.dispose();
  }

  void _handleScroll() {
    final scrolled = _scrollController.hasClients && _scrollController.offset > 4;
    if (scrolled != _isScrolled) {
      setState(() => _isScrolled = scrolled);
    }
  }

  void _scrollToPopular() {
    final target = _popularSectionKey.currentContext;
    if (target != null) {
      Scrollable.ensureVisible(
        target,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeInOutCubic,
      );
    }
  }

  void _showNotificationsSheet(BuildContext context) {
    showAppBottomSheet<void>(
      context,
      builder: (sheetContext) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Notifications', style: AppTextStyles.h2),
          const SizedBox(height: 12),
          const ListTile(
            contentPadding: EdgeInsets.zero,
            leading: CircleAvatar(
              backgroundColor: AppColors.primarySoft,
              child: Icon(
                Icons.local_offer_rounded,
                color: AppColors.primary,
              ),
            ),
            title: Text(
              '20% OFF on your first SpiceCraft order!',
              style: AppTextStyles.title,
            ),
            subtitle: Text(
              'Use code FIRST20 at checkout above ₹249.',
              style: AppTextStyles.bodyMuted,
            ),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const CircleAvatar(
              backgroundColor: AppColors.successSoft,
              child: Icon(
                Icons.soup_kitchen_rounded,
                color: AppColors.success,
              ),
            ),
            title: const Text(
              'Order #SC-10428 is being prepared',
              style: AppTextStyles.title,
            ),
            subtitle: const Text(
              'Estimated delivery in 18 mins.',
              style: AppTextStyles.bodyMuted,
            ),
            onTap: () {
              Navigator.pop(sheetContext);
              context.push('/orders/SC-10428');
            },
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final popular = DummyFoodData.popularFoods;
    final bestSellers = DummyFoodData.bestSellerFoods;
    final recommended = DummyFoodData.recommendedFoods;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            // Fixed Top Header + Search Bar (stays completely still while scrolling)
            AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              decoration: BoxDecoration(
                color: AppColors.secondary,
                border: const Border(
                  bottom: BorderSide(color: AppColors.border),
                ),
                boxShadow: _isScrolled
                    ? [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.06),
                          blurRadius: 12,
                          offset: const Offset(0, 4),
                        ),
                      ]
                    : null,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Selector<CartProvider, AddressModel>(
                    selector: (_, cart) => cart.selectedAddress,
                    builder: (context, selectedAddress, _) {
                      final cart = context.read<CartProvider>();
                      return AppHeader(
                        addressLabel: selectedAddress.label,
                        addressDetail: selectedAddress.fullAddress,
                        onLocationTap: () => showAddressSelectionSheet(
                          context,
                          title: 'Select Delivery Address',
                          addresses: cart.addresses,
                          selectedAddressId: selectedAddress.id,
                          onSelectAddress: cart.selectAddress,
                        ),
                        onNotificationTap: () =>
                            _showNotificationsSheet(context),
                        onProfileTap: () => context.go('/profile'),
                      );
                    },
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                    child: SearchBarWidget(
                      readOnly: true,
                      hintText: 'Search for dishes...',
                      onTap: () => context.go('/search'),
                    ),
                  ),
                ],
              ),
            ),

            // Scrollable Home Content
            Expanded(
              child: CustomScrollView(
                controller: _scrollController,
                scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                physics: const BouncingScrollPhysics(),
                slivers: [
                  const SliverToBoxAdapter(child: SizedBox(height: 14)),

            // 3. Promotional Banner
            SliverToBoxAdapter(
              child: PromoBanner(onOrderNow: _scrollToPopular),
            ),

            // 4. Food Categories
            SliverToBoxAdapter(
              child: CategoryList(
                categories: DummyCategoryData.categories,
                onCategoryTap: (category) {
                  context.go('/categories?category=${category.name}');
                },
                onSeeAllTap: () => context.go('/categories'),
              ),
            ),

            // 5. Popular Dishes
            SliverToBoxAdapter(
              key: _popularSectionKey,
              child: FoodListSection(
                title: 'Popular Dishes',
                subtitle: 'Most loved dishes from our kitchen',
                actionLabel: 'Explore',
                onActionTap: () => context.go('/categories'),
                child: SizedBox(
                  height: 242,
                  child: ListView.separated(
                    scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.lg,
                    ),
                    itemCount: popular.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 14),
                    itemBuilder: (context, index) {
                      final food = popular[index];
                      return Selector<CartProvider, int>(
                        selector: (_, cart) => cart.getQuantityForFood(food.id),
                        builder: (context, quantity, _) {
                          final cart = context.read<CartProvider>();
                          return FoodCard(
                            food: food,
                            width: 218,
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
              ),
            ),

            // 6. Best Sellers
            SliverToBoxAdapter(
              child: FoodListSection(
                title: 'Best Sellers',
                subtitle: 'Signature recipes ordered every day',
                child: SizedBox(
                  height: 124,
                  child: ListView.separated(
                    scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.lg,
                    ),
                    itemCount: bestSellers.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 12),
                    itemBuilder: (context, index) {
                      final food = bestSellers[index];
                      return Selector<CartProvider, int>(
                        selector: (_, cart) => cart.getQuantityForFood(food.id),
                        builder: (context, quantity, _) {
                          final cart = context.read<CartProvider>();
                          return BestSellerCard(
                            food: food,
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
              ),
            ),

            // 7. Recommended For You (2-Column Grid)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.fromLTRB(16, 22, 16, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Recommended For You', style: AppTextStyles.h2),
                    SizedBox(height: 2),
                    Text(
                      'Handpicked dishes crafted for your cravings',
                      style: AppTextStyles.bodyMuted,
                    ),
                  ],
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: AppDimensions.lg),
              sliver: SliverGrid(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 14,
                  crossAxisSpacing: 12,
                  childAspectRatio: 0.67,
                ),
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final food = recommended[index];
                    return Selector<CartProvider, int>(
                      selector: (_, cart) => cart.getQuantityForFood(food.id),
                      builder: (context, quantity, _) {
                        final cart = context.read<CartProvider>();
                        return RecommendedFoodCard(
                          food: food,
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
                  childCount: recommended.length,
                ),
              ),
            ),

            // 8. Special Offers
            SliverToBoxAdapter(
              child: FoodListSection(
                title: 'Special Offers',
                subtitle: 'Tap any coupon to apply in your cart',
                child: SizedBox(
                  height: 162,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.lg,
                    ),
                    itemCount: DummyFoodData.coupons.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 14),
                    itemBuilder: (context, index) {
                      final coupon = DummyFoodData.coupons[index];
                      return Selector<CartProvider, String?>(
                        selector: (_, cart) => cart.appliedCoupon?.code,
                        builder: (context, appliedCode, _) {
                          return CouponCard(
                            coupon: coupon,
                            width: 248,
                            isApplied: appliedCode == coupon.code,
                            onApply: () {
                              final error = context
                                  .read<CartProvider>()
                                  .applyCoupon(coupon.code);
                              showAppSnackBar(
                                context,
                                error ??
                                    'Coupon ${coupon.code} applied to your cart!',
                              );
                            },
                          );
                        },
                      );
                    },
                  ),
                ),
              ),
            ),

            const SliverToBoxAdapter(child: SizedBox(height: 28)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
