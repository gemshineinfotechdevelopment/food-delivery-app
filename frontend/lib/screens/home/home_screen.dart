import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';
import '../../models/address_model.dart';
import '../../models/category_model.dart';
import '../../models/food_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/cart/cart_item_card.dart';
import '../../widgets/cart/coupon_card.dart';
import '../../widgets/checkout/address_card.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/common/custom_search_bar.dart';
import '../../widgets/home/app_header.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/food_card.dart';
import '../../widgets/home/food_list_section.dart';
import '../../widgets/home/menu_time_sections.dart';
import '../../widgets/home/promo_banner.dart';
import '../../widgets/profile/profile_sheet.dart';

enum HomeSortOption {
  recommended(
    label: 'Relevance (Default)',
    subtitle: 'Curated kitchen order',
    icon: Icons.auto_awesome_rounded,
  ),
  ratingHighToLow(
    label: 'Rating: High to Low',
    subtitle: 'Top-rated dishes first',
    icon: Icons.star_rounded,
  ),
  priceLowToHigh(
    label: 'Price: Low to High',
    subtitle: 'Most affordable dishes first',
    icon: Icons.trending_down_rounded,
  ),
  priceHighToLow(
    label: 'Price: High to Low',
    subtitle: 'Chef specials & platters first',
    icon: Icons.trending_up_rounded,
  ),
  fastestPrep(
    label: 'Fastest Prep Time',
    subtitle: 'Quickest dishes to your door',
    icon: Icons.schedule_rounded,
  );

  const HomeSortOption({
    required this.label,
    required this.subtitle,
    required this.icon,
  });

  final String label;
  final String subtitle;
  final IconData icon;
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final GlobalKey _popularSectionKey = GlobalKey();
  final ScrollController _scrollController = ScrollController();
  bool _isScrolled = false;
  HomeSortOption _sortOption = HomeSortOption.recommended;
  FoodType? _selectedFoodType;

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

  int _prepMinutes(FoodModel food) {
    return int.tryParse(food.prepTime.split(' ').first) ?? 999;
  }

  List<FoodModel> _filterAndSortFoods(List<FoodModel> source) {
    final filtered = _selectedFoodType == null
        ? source
        : source.where((food) => food.foodType == _selectedFoodType).toList();

    if (_sortOption == HomeSortOption.recommended) return filtered;
    final sorted = List<FoodModel>.from(filtered);
    switch (_sortOption) {
      case HomeSortOption.recommended:
        break;
      case HomeSortOption.ratingHighToLow:
        sorted.sort((a, b) => b.rating.compareTo(a.rating));
      case HomeSortOption.priceLowToHigh:
        sorted.sort((a, b) => a.price.compareTo(b.price));
      case HomeSortOption.priceHighToLow:
        sorted.sort((a, b) => b.price.compareTo(a.price));
      case HomeSortOption.fastestPrep:
        sorted.sort((a, b) => _prepMinutes(a).compareTo(_prepMinutes(b)));
    }
    return sorted;
  }

  void _showSortSheet() {
    showAppBottomSheet<void>(
      context,
      isScrollControlled: true,
      builder: (sheetContext) {
        return ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(sheetContext).height * 0.68,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text('Sort Dishes', style: AppTextStyles.h2),
                    ),
                    if (_sortOption != HomeSortOption.recommended)
                      TextButton(
                        onPressed: () {
                          setState(
                            () => _sortOption = HomeSortOption.recommended,
                          );
                          Navigator.pop(sheetContext);
                        },
                        child: const Text(
                          'Reset',
                          style: TextStyle(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                const Text(
                  'Choose how dishes are ordered on Home',
                  style: AppTextStyles.bodyMuted,
                ),
                const SizedBox(height: 14),
                ...HomeSortOption.values.map((option) {
                  final selected = option == _sortOption;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Material(
                      color: selected
                          ? AppColors.primarySoft
                          : AppColors.background,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusMd,
                      ),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusMd,
                        ),
                        onTap: () {
                          setState(() => _sortOption = option);
                          Navigator.pop(sheetContext);
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 12,
                          ),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusMd,
                            ),
                            border: Border.all(
                              color: selected
                                  ? AppColors.primary
                                  : AppColors.border,
                              width: selected ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 36,
                                height: 36,
                                decoration: BoxDecoration(
                                  color: selected
                                      ? AppColors.primary
                                      : AppColors.secondary,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Icon(
                                  option.icon,
                                  size: 18,
                                  color: selected
                                      ? Colors.white
                                      : AppColors.textDark,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      option.label,
                                      style: AppTextStyles.title.copyWith(
                                        color: selected
                                            ? AppColors.primaryDark
                                            : AppColors.textDark,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      option.subtitle,
                                      style: AppTextStyles.caption,
                                    ),
                                  ],
                                ),
                              ),
                              Icon(
                                selected
                                    ? Icons.check_circle_rounded
                                    : Icons.radio_button_unchecked_rounded,
                                size: 20,
                                color: selected
                                    ? AppColors.primary
                                    : AppColors.textMuted,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                }),
              ],
            ),
          ),
        );
      },
    );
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
    final menu = context.watch<MenuProvider>();
    final popular = _filterAndSortFoods(menu.popularFoods);
    final bestSellers = _filterAndSortFoods(menu.bestSellerFoods);
    final recommended = _filterAndSortFoods(menu.recommendedFoods);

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
                        onProfileTap: () => showProfileSheet(context),
                      );
                    },
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                    child: SearchBarWidget(
                      readOnly: true,
                      hintText: 'Search for dishes...',
                      hasActiveFilter: _sortOption != HomeSortOption.recommended,
                      onTap: () => context.push('/search'),
                      onFilterTap: _showSortSheet,
                    ),
                  ),
                ],
              ),
            ),

            // Scrollable Home Content
            Expanded(
              child: RefreshIndicator(
                color: AppColors.primary,
                onRefresh: menu.refreshMenu,
                child: CustomScrollView(
                  controller: _scrollController,
                  scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                  physics: const AlwaysScrollableScrollPhysics(
                    parent: BouncingScrollPhysics(),
                  ),
                  slivers: [
                  const SliverToBoxAdapter(child: SizedBox(height: 14)),

            if (_sortOption != HomeSortOption.recommended)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.primarySoft,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusMd,
                      ),
                      border: Border.all(
                        color: AppColors.primary.withValues(alpha: 0.3),
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          _sortOption.icon,
                          size: 16,
                          color: AppColors.primary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Sorted by: ${_sortOption.label}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textDark,
                            ),
                          ),
                        ),
                        GestureDetector(
                          onTap: () => setState(
                            () => _sortOption = HomeSortOption.recommended,
                          ),
                          child: const Text(
                            'Reset',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.primary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),

            // 3. Promotional Banner
            SliverToBoxAdapter(
              child: PromoBanner(onOrderNow: _scrollToPopular),
            ),

            // 3b. Active Meal Time Indicator
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: menu.openMealTimes.isNotEmpty
                        ? AppColors.successSoft
                        : AppColors.primarySoft,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    border: Border.all(
                      color: menu.openMealTimes.isNotEmpty
                          ? AppColors.success.withValues(alpha: 0.35)
                          : AppColors.primary.withValues(alpha: 0.32),
                    ),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Icon(
                          Icons.schedule_rounded,
                          size: 16,
                          color: menu.openMealTimes.isNotEmpty
                              ? AppColors.success
                              : AppColors.primary,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              menu.servingSummary,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: menu.openMealTimes.isNotEmpty
                                    ? AppColors.success
                                    : AppColors.primaryDark,
                              ),
                            ),
                            if (menu.openMealTimes.isNotEmpty &&
                                menu.closedMealsNotice != null) ...[
                              const SizedBox(height: 2),
                              Text(
                                menu.closedMealsNotice!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

            // 4. Food Categories (independent categories + product-level Veg/Non-Veg filter)
            SliverToBoxAdapter(
              child: CategoryList(
                categories: menu.categories,
                selectedFoodType: _selectedFoodType,
                onFoodTypeTap: (foodType) {
                  if (_selectedFoodType == foodType) return;
                  setState(() => _selectedFoodType = foodType);
                },
                onCategoryTap: (category) {
                  final foodTypeQuery = _selectedFoodType != null
                      ? '&food_type=${_selectedFoodType!.apiValue}'
                      : '';
                  context.push(
                    '/categories?category=${Uri.encodeComponent(category.name)}$foodTypeQuery',
                  );
                },
                onSeeAllTap: () {
                  final foodTypeQuery = _selectedFoodType != null
                      ? '?food_type=${_selectedFoodType!.apiValue}'
                      : '';
                  context.push('/categories$foodTypeQuery');
                },
              ),
            ),

            // 5. Popular Dishes
            if (popular.isNotEmpty)
              SliverToBoxAdapter(
                key: _popularSectionKey,
                child: FoodListSection(
                  title: 'Popular Dishes',
                  subtitle: 'Most loved dishes from our kitchen',
                  actionLabel: 'Explore',
                  onActionTap: () {
                    final foodTypeQuery = _selectedFoodType != null
                        ? '?food_type=${_selectedFoodType!.apiValue}'
                        : '';
                    context.push('/categories$foodTypeQuery');
                  },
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
                          selector: (_, cart) =>
                              cart.getQuantityForFood(food.id),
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
            if (bestSellers.isNotEmpty)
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
                          selector: (_, cart) =>
                              cart.getQuantityForFood(food.id),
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

            // 6b. Menu Time Sections (Breakfast / Lunch / Dinner with OPEN / UNAVAILABLE status)
            SliverToBoxAdapter(
              child: MenuTimeSections(
                selectedFoodType: _selectedFoodType,
                sortAndFilterFoods: _filterAndSortFoods,
                onFoodTap: (food) =>
                    context.push('/food/${food.id}', extra: food),
              ),
            ),

            // 7. Recommended For You (2-Column Grid)
            if (recommended.isNotEmpty) ...[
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
            ],

            if (popular.isEmpty && bestSellers.isEmpty && recommended.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
                  child: Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: AppColors.secondary,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusLg,
                      ),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: Column(
                      children: [
                        const Icon(
                          Icons.restaurant_menu_rounded,
                          size: 32,
                          color: AppColors.primary,
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'No Dishes Open Right Now',
                          style: AppTextStyles.h3,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          menu.servingSummary,
                          textAlign: TextAlign.center,
                          style: AppTextStyles.bodyMuted,
                        ),
                      ],
                    ),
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
            ),
            const FloatingCartBar(),
          ],
        ),
      ),
    );
  }
}
