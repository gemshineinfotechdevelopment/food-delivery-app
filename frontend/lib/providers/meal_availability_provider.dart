import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/category_model.dart';
import '../models/food_model.dart';
import '../models/meal_time_model.dart';
import 'menu_provider.dart';

/// Shared MenuProvider bridge overridden inside ProviderScope so Riverpod widgets
/// stay seamlessly synchronized with existing Provider-based screens & tests.
final menuProviderInstanceProvider = Provider<MenuProvider>((ref) {
  throw UnimplementedError(
    'menuProviderInstanceProvider must be overridden in ProviderScope.',
  );
});

@immutable
class MealAvailabilityState {
  const MealAvailabilityState({
    required this.primaryMeals,
    required this.allMeals,
    required this.foodsByMealId,
    required this.categories,
    required this.currentTime,
    required this.isLoading,
    required this.isBackendConnected,
    this.serverTimeIst,
    this.errorMessage,
  });

  final List<MealTimeSlot> primaryMeals;
  final List<MealTimeSlot> allMeals;
  final Map<String, List<FoodModel>> foodsByMealId;
  final List<CategoryModel> categories;
  final DateTime currentTime;
  final bool isLoading;
  final bool isBackendConnected;
  final String? serverTimeIst;
  final String? errorMessage;

  List<FoodModel> foodsForMeal(
    String mealId, {
    FoodType? foodType,
  }) {
    final items = foodsByMealId[mealId.toLowerCase()] ?? const <FoodModel>[];
    if (foodType == null) return items;
    return items.where((food) => food.foodType == foodType).toList();
  }
}

class MealAvailabilityNotifier extends Notifier<MealAvailabilityState> {
  MenuProvider? _attachedMenu;

  @override
  MealAvailabilityState build() {
    final menu = ref.watch(menuProviderInstanceProvider);
    if (_attachedMenu != menu) {
      _attachedMenu?.removeListener(_handleMenuUpdated);
      _attachedMenu = menu;
      menu.addListener(_handleMenuUpdated);
      ref.onDispose(() {
        menu.removeListener(_handleMenuUpdated);
        _attachedMenu = null;
      });
    }
    return _snapshotFromMenu(menu);
  }

  void _handleMenuUpdated() {
    final menu = _attachedMenu;
    if (menu == null) return;
    state = _snapshotFromMenu(menu);
  }

  MealAvailabilityState _snapshotFromMenu(MenuProvider menu) {
    final primaryMeals = menu.primaryMealSections;
    final foodsByMealId = <String, List<FoodModel>>{
      for (final slot in menu.mealTimes)
        slot.id.toLowerCase(): menu.foodsForMealTime(slot.id),
    };
    return MealAvailabilityState(
      primaryMeals: primaryMeals,
      allMeals: menu.mealTimes,
      foodsByMealId: foodsByMealId,
      categories: menu.categories,
      currentTime: menu.currentTime,
      isLoading: menu.isLoading,
      isBackendConnected: menu.isBackendConnected,
      serverTimeIst: menu.serverTimeIst,
      errorMessage: menu.errorMessage,
    );
  }

  Future<void> refresh() async {
    final menu = ref.read(menuProviderInstanceProvider);
    await menu.refreshMenu(showLoader: true);
    state = _snapshotFromMenu(menu);
  }
}

final mealAvailabilityProvider =
    NotifierProvider<MealAvailabilityNotifier, MealAvailabilityState>(
      MealAvailabilityNotifier.new,
    );
