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
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/common/dish_skeleton.dart';
import '../../widgets/home/app_header.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/food_card.dart';
import '../../widgets/home/food_list_section.dart';
import '../../widgets/home/promo_banner.dart';
import '../../widgets/home/recommended_dishes_grid.dart';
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
  final GlobalKey _recommendedSectionKey = GlobalKey();
  final ScrollController _scrollController = ScrollController();
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocusNode = FocusNode();
  bool _isScrolled = false;
  bool _isSearchExpanded = false;
  String _searchQuery = '';
  HomeSortOption _sortOption = HomeSortOption.recommended;
  FoodType? _selectedFoodType;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_handleScroll);
  }

  @override
  void dispose() {
    _searchController.dispose();
    _searchFocusNode.dispose();
    _scrollController
      ..removeListener(_handleScroll)
      ..dispose();
    super.dispose();
  }

  void _toggleSearch() {
    if (_isSearchExpanded) {
      _closeSearch();
    } else {
      setState(() => _isSearchExpanded = true);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _isSearchExpanded) {
          _searchFocusNode.requestFocus();
        }
      });
    }
  }

  void _closeSearch() {
    _searchController.clear();
    FocusScope.of(context).unfocus();
    setState(() {
      _isSearchExpanded = false;
      _searchQuery = '';
    });
  }

  void _handleScroll() {
    final scrolled = _scrollController.hasClients && _scrollController.offset > 4;
    if (scrolled != _isScrolled) {
      setState(() => _isScrolled = scrolled);
    }
  }

  void _scrollToRecommended() {
    final target = _recommendedSectionKey.currentContext;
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
                    Expanded(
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
                Text(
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
          Text('Notifications', style: AppTextStyles.h2),
          const SizedBox(height: 12),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: CircleAvatar(
              backgroundColor: AppColors.primarySoft,
              child: const Icon(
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
            leading: CircleAvatar(
              backgroundColor: AppColors.successSoft,
              child: const Icon(
                Icons.soup_kitchen_rounded,
                color: AppColors.success,
              ),
            ),
            title: Text(
              'Order #10428 is being prepared',
              style: AppTextStyles.title,
            ),
            subtitle: Text(
              'Estimated delivery in 18 mins.',
              style: AppTextStyles.bodyMuted,
            ),
            onTap: () {
              Navigator.pop(sheetContext);
              context.push('/orders/10428');
            },
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final menu = context.watch<MenuProvider>();
    final isInitialLoading = menu.isLoading && !menu.hasLoadedOnce;
    final trimmedSearch = _searchQuery.trim();
    final isShowingSearchResults = _isSearchExpanded && trimmedSearch.isNotEmpty;
    final searchResults = isShowingSearchResults
        ? _filterAndSortFoods(
            menu.searchFoods(
              trimmedSearch,
              foodType: _selectedFoodType,
              includeClosed: true,
            ),
          )
        : const <FoodModel>[];
    final bestSellers = _filterAndSortFoods(menu.bestSellerFoods);
    final recommended = _filterAndSortFoods(menu.activeRecommendedDishes);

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
                border: Border(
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
                        isSearchExpanded: _isSearchExpanded,
                        hasActiveFilter:
                            _sortOption != HomeSortOption.recommended,
                        onSearchTap: _toggleSearch,
                        onFilterTap: _showSortSheet,
                        searchController: _searchController,
                        searchFocusNode: _searchFocusNode,
                        onSearchChanged: (value) {
                          if (_searchQuery != value) {
                            setState(() => _searchQuery = value);
                          }
                        },
                        onSearchSubmitted: (value) {
                          final trimmed = value.trim();
                          if (trimmed.isNotEmpty) {
                            context
                                .read<CartProvider>()
                                .addRecentSearch(trimmed);
                          }
                        },
                        onSearchClear: () {
                          _searchController.clear();
                          setState(() => _searchQuery = '');
                          _searchFocusNode.requestFocus();
                        },
                        onSearchClose: _closeSearch,
                        onLocationTap: () => showAddressSelectionSheet(
                          context,
                          title: 'Select Delivery Address',
                          addresses: cart.addresses,
                          selectedAddressId: selectedAddress.id,
                          onSelectAddress: cart.selectAddress,
                          onSaveAddress: cart.addOrUpdateAddress,
                        ),
                        onNotificationTap: () =>
                            _showNotificationsSheet(context),
                        onProfileTap: () => showProfileSheet(context),
                      );
                    },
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
                            style: TextStyle(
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

            // 3. Inline Search Results when typing in expanded Home search box
            if (isShowingSearchResults) ...[
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Results for "$trimmedSearch" (${searchResults.length})',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTextStyles.h2,
                        ),
                      ),
                      TextButton(
                        onPressed: _closeSearch,
                        child: const Text(
                          'Close',
                          style: TextStyle(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (searchResults.isEmpty)
                SliverToBoxAdapter(
                  child: CustomEmptyState(
                    icon: Icons.search_off_rounded,
                    title: 'No dishes found for "$trimmedSearch"',
                    subtitle:
                        'Try searching another dish name or clear your search.',
                    actionLabel: 'Clear Search',
                    onAction: () {
                      _searchController.clear();
                      setState(() => _searchQuery = '');
                      _searchFocusNode.requestFocus();
                    },
                  ),
                )
              else
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                  sliver: SliverList.separated(
                    itemCount: searchResults.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final food = searchResults[index];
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
            ] else ...[
            // 3. Promotional Banner
            SliverToBoxAdapter(
              child: PromoBanner(onOrderNow: _scrollToRecommended),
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

            // 5. Recommended Dishes (2-column grid of up to 10 dishes directly below Food Categories)
            if (isInitialLoading || recommended.isNotEmpty)
              SliverToBoxAdapter(
                key: _recommendedSectionKey,
                child: RecommendedDishesGrid(
                  dishes: recommended,
                  isLoading: isInitialLoading,
                  onDishTap: (food) =>
                      context.push('/food/${food.id}', extra: food),
                  onSeeAllTap: () {
                    final foodTypeQuery = _selectedFoodType != null
                        ? '?food_type=${_selectedFoodType!.apiValue}'
                        : '';
                    context.push('/recommended$foodTypeQuery');
                  },
                ),
              ),

            // 6. Best Sellers (explicitly selected via Best Seller checkbox/toggle)
            if (isInitialLoading || bestSellers.isNotEmpty)
              SliverToBoxAdapter(
                child: FoodListSection(
                  title: 'Best Sellers',
                  subtitle: 'Signature recipes ordered every day',
                  child: SizedBox(
                    height: 144,
                    child: isInitialLoading
                        ? ListView.separated(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppDimensions.lg,
                            ),
                            itemCount: 3,
                            separatorBuilder: (_, _) =>
                                const SizedBox(width: 12),
                            itemBuilder: (_, _) =>
                                const DishHorizontalCardSkeleton(width: 272),
                          )
                        : ListView.separated(
                            scrollCacheExtent:
                                const ScrollCacheExtent.pixels(0),
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppDimensions.lg,
                            ),
                            itemCount: bestSellers.length,
                            separatorBuilder: (_, _) =>
                                const SizedBox(width: 12),
                            itemBuilder: (context, index) {
                              final food = bestSellers[index];
                              final isAvailable = menu.isFoodAvailable(food);
                              final unavailableReason =
                                  menu.unavailableReasonForFood(food);
                              return Selector<CartProvider, int>(
                                selector: (_, cart) =>
                                    cart.getQuantityForFood(food.id),
                                builder: (context, quantity, _) {
                                  final cart = context.read<CartProvider>();
                                  return BestSellerCard(
                                    food: food,
                                    quantity: quantity,
                                    isAvailable: isAvailable,
                                    unavailableReason: unavailableReason,
                                    onTap: () => context.push(
                                      '/food/${food.id}',
                                      extra: food,
                                    ),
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
                ),
              ),

            // 7. Empty State
            if (!isInitialLoading &&
                bestSellers.isEmpty &&
                recommended.isEmpty)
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
                        Text(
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
              child: Selector<CartProvider, List<CouponModel>>(
                selector: (_, cart) => cart.availableCoupons,
                builder: (context, coupons, _) {
                  if (coupons.isEmpty) {
                    return const SizedBox.shrink();
                  }
                  return FoodListSection(
                  title: 'Special Offers',
                  subtitle: 'Tap any coupon to apply in your cart',
                  child: SizedBox(
                    height: 162,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppDimensions.lg,
                      ),
                      itemCount: coupons.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 14),
                      itemBuilder: (context, index) {
                        final coupon = coupons[index];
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
                );
                },
              ),
            ),

            const SliverToBoxAdapter(child: SizedBox(height: 28)),
            ],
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
