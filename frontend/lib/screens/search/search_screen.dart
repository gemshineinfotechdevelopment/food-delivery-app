import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';
import '../../models/category_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/cart/cart_item_card.dart';
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/common/custom_search_bar.dart';
import '../../widgets/home/category_card.dart';
import '../../widgets/home/food_card.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({
    super.key,
    this.showBackButton = false,
    this.autofocus = false,
  });

  final bool showBackButton;
  final bool autofocus;

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final TextEditingController _controller = TextEditingController();
  String _query = '';
  FoodType? _selectedFoodType;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _selectKeyword(String keyword) {
    _controller.text = keyword;
    _controller.selection = TextSelection.fromPosition(
      TextPosition(offset: keyword.length),
    );
    context.read<CartProvider>().addRecentSearch(keyword);
    if (_query != keyword) {
      setState(() => _query = keyword);
    }
  }

  @override
  Widget build(BuildContext context) {
    final menu = context.watch<MenuProvider>();
    final trimmed = _query.trim();
    final results = menu.searchFoods(
      trimmed,
      foodType: _selectedFoodType,
    );

    final canPop = widget.showBackButton || context.canPop();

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
        title: const Text('Search Menu'),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            color: AppColors.secondary,
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
            child: Column(
              children: [
                SearchBarWidget(
                  controller: _controller,
                  showFilter: false,
                  autofocus: widget.autofocus,
                  hintText: 'Search biryani, dosa, egg fried rice...',
                  onChanged: (value) {
                    if (_query != value) {
                      setState(() => _query = value);
                    }
                  },
                  onSubmitted: (value) =>
                      context.read<CartProvider>().addRecentSearch(value),
                  onClear: () {
                    _controller.clear();
                    if (_query.isNotEmpty) {
                      setState(() => _query = '');
                    }
                  },
                ),
                const SizedBox(height: 10),
                DietarySelectorBar(
                  padding: EdgeInsets.zero,
                  selectedFoodType: _selectedFoodType,
                  onFoodTypeTap: (foodType) {
                    if (_selectedFoodType != foodType) {
                      setState(() => _selectedFoodType = foodType);
                    }
                  },
                ),
              ],
            ),
          ),
          Expanded(
            child: trimmed.isEmpty
                ? SingleChildScrollView(
                    padding: const EdgeInsets.all(AppDimensions.lg),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Selector<CartProvider, List<String>>(
                          selector: (_, cart) => cart.recentSearches,
                          builder: (context, recentSearches, _) {
                            if (recentSearches.isEmpty) {
                              return const SizedBox.shrink();
                            }
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Recent Searches',
                                  style: AppTextStyles.h3,
                                ),
                                const SizedBox(height: 10),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: recentSearches.map((term) {
                                    return InputChip(
                                      avatar: const Icon(
                                        Icons.history_rounded,
                                        size: 16,
                                        color: AppColors.textMuted,
                                      ),
                                      label: Text(term),
                                      backgroundColor: AppColors.secondary,
                                      side: const BorderSide(
                                        color: AppColors.border,
                                      ),
                                      onPressed: () => _selectKeyword(term),
                                      onDeleted: () => context
                                          .read<CartProvider>()
                                          .removeRecentSearch(term),
                                    );
                                  }).toList(),
                                ),
                                const SizedBox(height: 22),
                              ],
                            );
                          },
                        ),
                        const Text(
                          'Popular Cravings',
                          style: AppTextStyles.h3,
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: DummyFoodData.searchSuggestions.map((tag) {
                            return ActionChip(
                              avatar: const Icon(
                                Icons.trending_up_rounded,
                                size: 16,
                                color: AppColors.primary,
                              ),
                              label: Text(tag),
                              backgroundColor: AppColors.primarySoft,
                              side: BorderSide.none,
                              labelStyle: const TextStyle(
                                color: AppColors.primary,
                                fontWeight: FontWeight.w700,
                              ),
                              onPressed: () => _selectKeyword(tag),
                            );
                          }).toList(),
                        ),
                      ],
                    ),
                  )
                : results.isEmpty
                    ? CustomEmptyState(
                        icon: Icons.search_off_rounded,
                        title: 'No dishes found for "$_query"',
                        subtitle:
                            'Try searching for Biryani, Dosa, Paneer, Fries, or Desserts.',
                        actionLabel: 'Clear Search',
                        onAction: () {
                          _controller.clear();
                          setState(() => _query = '');
                        },
                      )
                    : ListView.separated(
                        scrollCacheExtent: const ScrollCacheExtent.pixels(0),
                        padding: const EdgeInsets.all(AppDimensions.lg),
                        itemCount: results.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final food = results[index];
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
                                width: double.infinity,
                                quantity: quantity,
                                isAvailable: isAvailable,
                                unavailableReason: unavailableReason,
                                onTap: () {
                                  cart.addRecentSearch(_query);
                                  context.push('/food/${food.id}', extra: food);
                                },
                                onAdd: () => cart.incrementFoodSimple(food),
                                onIncrement: () =>
                                    cart.incrementFoodSimple(food),
                                onDecrement: () =>
                                    cart.decrementFoodSimple(food),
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
