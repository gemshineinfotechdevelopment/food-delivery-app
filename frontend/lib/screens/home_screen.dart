import 'package:material_ui/material_ui.dart';

import '../data/food_data.dart';
import '../widgets/bottom_navigation.dart';
import '../widgets/category_section.dart';
import '../widgets/food_card.dart';
import '../widgets/home_header.dart';
import '../widgets/promo_banner.dart';
import '../widgets/search_bar.dart';

enum DietaryFilter { all, vegOnly, nonVegOnly, topRated }

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ScrollController _scrollController = ScrollController();
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocusNode = FocusNode();

  final GlobalKey _categoriesKey = GlobalKey();
  final GlobalKey _popularKey = GlobalKey();

  String _selectedLocation = RestaurantInfo.savedLocations.first;
  String? _selectedCategory;
  String _searchQuery = '';
  DietaryFilter _dietaryFilter = DietaryFilter.all;
  int _bottomNavIndex = 0;

  final Map<String, int> _cartQuantities = {};

  @override
  void dispose() {
    _scrollController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    super.dispose();
  }

  int get _totalCartCount =>
      _cartQuantities.values.fold(0, (sum, count) => sum + count);

  double get _totalCartAmount {
    double total = 0;
    for (final entry in _cartQuantities.entries) {
      final match = FoodData.items.where((item) => item.id == entry.key);
      if (match.isNotEmpty) {
        total += match.first.price * entry.value;
      }
    }
    return total;
  }

  void _addToCart(FoodItem item) {
    setState(() {
      _cartQuantities[item.id] = (_cartQuantities[item.id] ?? 0) + 1;
    });
  }

  void _decrementFromCart(FoodItem item) {
    setState(() {
      final current = _cartQuantities[item.id] ?? 0;
      if (current <= 1) {
        _cartQuantities.remove(item.id);
      } else {
        _cartQuantities[item.id] = current - 1;
      }
    });
  }

  List<FoodItem> _applyFilters(List<FoodItem> source) {
    final query = _searchQuery.trim().toLowerCase();
    return source.where((item) {
      if (_selectedCategory != null && item.category != _selectedCategory) {
        return false;
      }
      if (query.isNotEmpty &&
          !item.name.toLowerCase().contains(query) &&
          !item.description.toLowerCase().contains(query) &&
          !item.category.toLowerCase().contains(query)) {
        return false;
      }
      switch (_dietaryFilter) {
        case DietaryFilter.all:
          return true;
        case DietaryFilter.vegOnly:
          return item.isVeg;
        case DietaryFilter.nonVegOnly:
          return !item.isVeg;
        case DietaryFilter.topRated:
          return item.rating >= 4.8;
      }
    }).toList();
  }

  bool get _hasActiveFilters =>
      _selectedCategory != null ||
      _searchQuery.trim().isNotEmpty ||
      _dietaryFilter != DietaryFilter.all;

  void _resetFilters() {
    setState(() {
      _selectedCategory = null;
      _searchQuery = '';
      _searchController.clear();
      _dietaryFilter = DietaryFilter.all;
    });
  }

  void _scrollToSection(GlobalKey key) {
    final targetContext = key.currentContext;
    if (targetContext != null) {
      Scrollable.ensureVisible(
        targetContext,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeInOutCubic,
      );
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.darkText,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          duration: const Duration(seconds: 2),
        ),
      );
  }

  void _showLocationPicker() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.background,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.border,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Choose Delivery Location',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkText,
                  ),
                ),
                const SizedBox(height: 12),
                ...RestaurantInfo.savedLocations.map((location) {
                  final isSelected = location == _selectedLocation;
                  return ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor: isSelected
                          ? AppColors.primarySoft
                          : AppColors.secondaryBackground,
                      child: Icon(
                        Icons.location_on_rounded,
                        color: isSelected
                            ? AppColors.primary
                            : AppColors.mutedText,
                      ),
                    ),
                    title: Text(
                      location,
                      style: TextStyle(
                        fontWeight:
                            isSelected ? FontWeight.w800 : FontWeight.w600,
                        color: AppColors.darkText,
                      ),
                    ),
                    trailing: isSelected
                        ? const Icon(
                            Icons.check_circle_rounded,
                            color: AppColors.primary,
                          )
                        : null,
                    onTap: () {
                      setState(() => _selectedLocation = location);
                      Navigator.pop(context);
                    },
                  );
                }),
              ],
            ),
          ),
        );
      },
    );
  }

  void _showFilterSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.background,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.border,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Filter Dishes',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkText,
                  ),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    _FilterOptionChip(
                      label: 'All Dishes',
                      selected: _dietaryFilter == DietaryFilter.all,
                      onTap: () {
                        setState(() => _dietaryFilter = DietaryFilter.all);
                        Navigator.pop(context);
                      },
                    ),
                    _FilterOptionChip(
                      label: 'Pure Veg',
                      selected: _dietaryFilter == DietaryFilter.vegOnly,
                      onTap: () {
                        setState(() => _dietaryFilter = DietaryFilter.vegOnly);
                        Navigator.pop(context);
                      },
                    ),
                    _FilterOptionChip(
                      label: 'Non-Veg',
                      selected: _dietaryFilter == DietaryFilter.nonVegOnly,
                      onTap: () {
                        setState(
                          () => _dietaryFilter = DietaryFilter.nonVegOnly,
                        );
                        Navigator.pop(context);
                      },
                    ),
                    _FilterOptionChip(
                      label: 'Rating 4.8+',
                      selected: _dietaryFilter == DietaryFilter.topRated,
                      onTap: () {
                        setState(() => _dietaryFilter = DietaryFilter.topRated);
                        Navigator.pop(context);
                      },
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _handleBottomNavTap(int index) {
    setState(() => _bottomNavIndex = index);
    switch (index) {
      case 0:
        _scrollController.animateTo(
          0,
          duration: const Duration(milliseconds: 380),
          curve: Curves.easeOutCubic,
        );
        break;
      case 1:
        _scrollToSection(_categoriesKey);
        break;
      case 2:
        _scrollController.animateTo(
          0,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
        );
        _searchFocusNode.requestFocus();
        break;
      case 3:
        if (_totalCartCount == 0) {
          _showMessage('Your cart is empty. Tap + ADD on any dish!');
        } else {
          _showMessage(
            '$_totalCartCount item(s) in bag • Subtotal ₹${_totalCartAmount.toInt()}',
          );
        }
        break;
      case 4:
        _showMessage('Welcome to ${RestaurantInfo.name}!');
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final popularList = _applyFilters(FoodData.popularDishes);
    final bestSellerList = _applyFilters(FoodData.bestSellers);
    final recommendedList = _applyFilters(FoodData.recommendedDishes);
    final allMatchingItems = _applyFilters(FoodData.items);

    return Scaffold(
      backgroundColor: AppColors.background,
      bottomNavigationBar: HomeBottomNavigation(
        currentIndex: _bottomNavIndex,
        cartCount: _totalCartCount,
        onTap: _handleBottomNavTap,
      ),
      body: SafeArea(
        child: CustomScrollView(
          controller: _scrollController,
          physics: const BouncingScrollPhysics(),
          slivers: [
            // 1. Top Header
            SliverToBoxAdapter(
              child: HomeHeader(
                selectedLocation: _selectedLocation,
                onChangeLocation: _showLocationPicker,
                onNotificationTap: () =>
                    _showMessage('20% OFF welcome offer is active today!'),
                onProfileTap: () => _handleBottomNavTap(4),
              ),
            ),

            // 2. Search Bar
            SliverToBoxAdapter(
              child: DishSearchBar(
                controller: _searchController,
                focusNode: _searchFocusNode,
                hasActiveFilter: _dietaryFilter != DietaryFilter.all,
                onChanged: (value) => setState(() => _searchQuery = value),
                onClear: () {
                  _searchController.clear();
                  setState(() => _searchQuery = '');
                },
                onFilterTap: _showFilterSheet,
              ),
            ),

            // 3. Promotional Banner
            SliverToBoxAdapter(
              child: PromoBanner(
                onOrderNow: () => _scrollToSection(_popularKey),
                onDessertsOfferTap: () {
                  setState(() => _selectedCategory = 'Desserts');
                  _scrollToSection(_categoriesKey);
                },
                onFreeDeliveryTap: () => _showMessage(
                  'Free delivery unlocked automatically on orders above ₹299!',
                ),
              ),
            ),

            // 4. Food Categories
            SliverToBoxAdapter(
              key: _categoriesKey,
              child: CategorySection(
                categories: FoodData.categories,
                selectedCategory: _selectedCategory,
                onCategorySelected: (category) {
                  setState(() => _selectedCategory = category);
                },
              ),
            ),

            // Active Filter Banner (when category/search/dietary filter active)
            if (_hasActiveFilters)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.secondaryBackground,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AppColors.primary.withValues(alpha: 0.25),
                      ),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.filter_alt_rounded,
                          size: 16,
                          color: AppColors.primary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Showing ${allMatchingItems.length} matching dish(es)',
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkText,
                            ),
                          ),
                        ),
                        GestureDetector(
                          onTap: _resetFilters,
                          child: const Text(
                            'Clear',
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

            if (_hasActiveFilters && allMatchingItems.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 24,
                    vertical: 36,
                  ),
                  child: Column(
                    children: [
                      const Icon(
                        Icons.search_off_rounded,
                        size: 54,
                        color: AppColors.mutedText,
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'No dishes match your filter',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: AppColors.darkText,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Try searching another dish or reset filters.',
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.mutedText,
                        ),
                      ),
                      const SizedBox(height: 14),
                      ElevatedButton(
                        onPressed: _resetFilters,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: const Text('Reset Filters'),
                      ),
                    ],
                  ),
                ),
              ),

            // 5. Popular Dishes
            if (popularList.isNotEmpty) ...[
              SliverToBoxAdapter(
                key: _popularKey,
                child: const _SectionHeader(
                  title: 'Popular Dishes',
                  subtitle: 'Most loved by our regulars',
                ),
              ),
              SliverToBoxAdapter(
                child: SizedBox(
                  height: 244,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: popularList.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 14),
                    itemBuilder: (context, index) {
                      final item = popularList[index];
                      return PopularFoodCard(
                        item: item,
                        quantity: _cartQuantities[item.id] ?? 0,
                        onAdd: () => _addToCart(item),
                        onIncrement: () => _addToCart(item),
                        onDecrement: () => _decrementFromCart(item),
                        onTap: () => _showMessage(
                          '${item.name} • ₹${item.price.toInt()}',
                        ),
                      );
                    },
                  ),
                ),
              ),
            ],

            // 6. Best Sellers
            if (bestSellerList.isNotEmpty) ...[
              const SliverToBoxAdapter(
                child: _SectionHeader(
                  title: 'Best Sellers',
                  subtitle: 'Signature kitchen favorites',
                ),
              ),
              SliverToBoxAdapter(
                child: SizedBox(
                  height: 114,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: bestSellerList.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 12),
                    itemBuilder: (context, index) {
                      final item = bestSellerList[index];
                      return BestSellerFoodCard(
                        item: item,
                        quantity: _cartQuantities[item.id] ?? 0,
                        onAdd: () => _addToCart(item),
                        onIncrement: () => _addToCart(item),
                        onDecrement: () => _decrementFromCart(item),
                        onTap: () => _showMessage(
                          '${item.name} • ₹${item.price.toInt()}',
                        ),
                      );
                    },
                  ),
                ),
              ),
            ],

            // 7. Recommended For You (2-Column Grid)
            if (recommendedList.isNotEmpty) ...[
              const SliverToBoxAdapter(
                child: _SectionHeader(
                  title: 'Recommended For You',
                  subtitle: 'Handpicked dishes for your taste',
                ),
              ),
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                sliver: SliverGrid(
                  gridDelegate:
                      const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 14,
                    crossAxisSpacing: 12,
                    childAspectRatio: 0.67,
                  ),
                  delegate: SliverChildBuilderDelegate(
                    (context, index) {
                      final item = recommendedList[index];
                      return RecommendedFoodCard(
                        item: item,
                        quantity: _cartQuantities[item.id] ?? 0,
                        onAdd: () => _addToCart(item),
                        onIncrement: () => _addToCart(item),
                        onDecrement: () => _decrementFromCart(item),
                        onTap: () => _showMessage(
                          '${item.name} • ₹${item.price.toInt()}',
                        ),
                      );
                    },
                    childCount: recommendedList.length,
                  ),
                ),
              ),
            ],

            // 8. Special Offers
            const SliverToBoxAdapter(
              child: _SectionHeader(
                title: 'Special Offers',
                subtitle: 'Exclusive coupons for SpiceCraft orders',
              ),
            ),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 152,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: FoodData.specialOffers.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 14),
                  itemBuilder: (context, index) {
                    final offer = FoodData.specialOffers[index];
                    return SpecialOfferCard(
                      offer: offer,
                      onApply: () => _showMessage(
                        'Coupon ${offer.code} copied for your order!',
                      ),
                    );
                  },
                ),
              ),
            ),

            // Bottom spacing
            const SliverToBoxAdapter(child: SizedBox(height: 28)),
          ],
        ),
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({
    required this.title,
    required this.subtitle,
  });

  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 22, 16, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: AppColors.darkText,
              letterSpacing: -0.3,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            style: const TextStyle(
              fontSize: 12.5,
              color: AppColors.mutedText,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}

class _FilterOptionChip extends StatelessWidget {
  const _FilterOptionChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onTap(),
      selectedColor: AppColors.primarySoft,
      backgroundColor: AppColors.secondaryBackground,
      side: BorderSide(
        color: selected ? AppColors.primary : AppColors.border,
      ),
      labelStyle: TextStyle(
        color: selected ? AppColors.primary : AppColors.darkText,
        fontWeight: FontWeight.w700,
      ),
    );
  }
}
