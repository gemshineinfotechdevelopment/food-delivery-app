import 'dart:async';

import 'package:flutter/foundation.dart';

import '../data/dummy_category_data.dart';
import '../data/dummy_food_data.dart';
import '../models/category_model.dart';
import '../models/food_model.dart';
import '../models/meal_time_model.dart';
import '../services/api_service.dart';

/// Holds live menu, categories, and automatic IST meal availability
/// synced via Dio from the backend/Supabase without needing an app restart.
class MenuProvider extends ChangeNotifier {
  MenuProvider({
    bool autoLoad = true,
    bool enablePolling = false,
    this.enforceMealTime = true,
    this.nowProvider,
  }) {
    if (autoLoad) {
      refreshMenu();
    }
    if (enablePolling) {
      _refreshTimer = Timer.periodic(const Duration(seconds: 10), (_) {
        refreshMenu(showLoader: false);
      });
      _scheduleNextMinuteTick();
    }
  }

  void _scheduleNextMinuteTick() {
    _clockTimer?.cancel();
    if (_disposed) return;
    final now = DateTime.now();
    final secondsUntilNextMinute = 60 - now.second + 1;
    _clockTimer = Timer(Duration(seconds: secondsUntilNextMinute), () {
      if (_disposed) return;
      notifyListeners();
      refreshAvailabilityOnly();
      _scheduleNextMinuteTick();
    });
  }

  final bool enforceMealTime;
  final DateTime Function()? nowProvider;
  Timer? _refreshTimer;
  Timer? _clockTimer;
  bool _disposed = false;

  List<CategoryModel> _categories = List.of(DummyCategoryData.categories);
  List<FoodModel> _foods = List.of(DummyFoodData.foods);
  List<MealTimeSlot> _mealTimes = List.of(MealTimeCatalog.slots);
  List<CouponModel> _coupons = List.of(DummyFoodData.coupons);
  String? _serverTimeIst;
  bool _hasServerCoupons = false;
  bool _isLoading = false;
  bool _isBackendConnected = false;
  bool _hasLoadedOnce = false;
  String? _errorMessage;

  List<CategoryModel> get categories =>
      _categories.where((c) => c.isActive).toList(growable: false);
  List<FoodModel> get allFoods => _foods;
  List<MealTimeSlot> get mealTimes => _mealTimes;
  List<CouponModel> get coupons => List.unmodifiable(_coupons);
  bool get hasServerCoupons => _hasServerCoupons;
  String? get serverTimeIst => _serverTimeIst;
  bool get isLoading => _isLoading;
  bool get isBackendConnected => _isBackendConnected;
  bool get hasLoadedOnce => _hasLoadedOnce;
  String? get errorMessage => _errorMessage;

  DateTime get currentTime => _currentTime;

  DateTime get _currentTime =>
      nowProvider != null ? nowProvider!() : MealTimeSlot.currentIstTime();

  /// Returns all configured menu windows with Breakfast, Lunch, Dinner prioritized in order.
  List<MealTimeSlot> get menuSections {
    const priority = {'breakfast': 0, 'lunch': 1, 'dinner': 2};
    final sorted = List<MealTimeSlot>.from(_mealTimes);
    sorted.sort((a, b) {
      final pa = priority[a.id.toLowerCase()] ?? 10;
      final pb = priority[b.id.toLowerCase()] ?? 10;
      if (pa != pb) return pa.compareTo(pb);
      return a.startMinutes.compareTo(b.startMinutes);
    });
    return sorted;
  }

  /// Always returns the three primary menus (Breakfast, Lunch, Dinner) in display order.
  List<MealTimeSlot> get primaryMealSections {
    const targetIds = ['breakfast', 'lunch', 'dinner'];
    final byId = <String, MealTimeSlot>{};
    for (final slot in _mealTimes) {
      final key = slot.id.trim().toLowerCase();
      if (targetIds.contains(key)) {
        byId[key] = slot;
      } else {
        final nameKey = slot.name.trim().toLowerCase();
        if (targetIds.contains(nameKey)) {
          byId[nameKey] = slot;
        }
      }
    }
    return [
      for (final id in targetIds)
        if (byId.containsKey(id)) byId[id]!,
    ];
  }

  bool isCategoryActive(FoodModel food) {
    final catId = food.categoryId.trim().toLowerCase();
    final catName = food.category.trim().toLowerCase();
    for (final cat in _categories) {
      if ((catId.isNotEmpty && cat.id.trim().toLowerCase() == catId) ||
          (catName.isNotEmpty && cat.name.trim().toLowerCase() == catName)) {
        return cat.isActive;
      }
    }
    return true;
  }

  /// True only when both the dish itself and its parent category are ON/active.
  bool isDishEnabled(FoodModel food) =>
      food.isActive && food.isAvailable && isCategoryActive(food);

  List<FoodModel> foodsForMealTime(
    String mealTimeId, {
    FoodType? foodType,
  }) {
    final normalizedId = mealTimeId.trim().toLowerCase();
    return _foods.where((food) {
      if (!isDishEnabled(food)) return false;
      if (foodType != null && food.foodType != foodType) return false;
      final effectiveIds = food.mealTimeIds.isNotEmpty
          ? food.mealTimeIds
          : MealTimeCatalog.mealTimeIdsForCategory(food.categoryId);
      return effectiveIds.any((id) => id.trim().toLowerCase() == normalizedId);
    }).toList(growable: false);
  }

  bool isFoodAvailable(FoodModel food) {
    if (!enforceMealTime) return true;
    return MealTimeCatalog.isAnyMealTimeOpen(
      food.mealTimeIds,
      categoryId: food.categoryId,
      catalog: _mealTimes,
      now: _currentTime,
    );
  }

  String? unavailableReasonForFood(FoodModel food) {
    if (!enforceMealTime) return null;
    return MealTimeCatalog.unavailableReasonFor(
      food.mealTimeIds,
      categoryId: food.categoryId,
      catalog: _mealTimes,
      now: _currentTime,
    );
  }

  List<FoodModel> get activeFoods {
    return _foods.where((f) {
      if (!isDishEnabled(f)) return false;
      if (!enforceMealTime) return true;
      return isFoodAvailable(f);
    }).toList(growable: false);
  }

  List<FoodModel> get popularFoods =>
      activeFoods.where((f) => f.isPopular).toList(growable: false);

  /// Active popular dishes that have an uploaded/available dish image (Admin-managed).
  List<FoodModel> get activePopularDishes => _foods
      .where(
        (f) => f.isPopular && isDishEnabled(f) && f.imageUrl.trim().isNotEmpty,
      )
      .toList(growable: false);

  List<FoodModel> _prioritizeAvailableFirst(Iterable<FoodModel> dishes) {
    final available = <FoodModel>[];
    final unavailable = <FoodModel>[];
    for (final food in dishes) {
      if (isFoodAvailable(food)) {
        available.add(food);
      } else {
        unavailable.add(food);
      }
    }
    return [...available, ...unavailable];
  }

  /// Active recommended dishes (Admin-managed), with currently open meal-time dishes first.
  List<FoodModel> get activeRecommendedDishes => _prioritizeAvailableFirst(
    _foods.where((f) => f.isRecommended && isDishEnabled(f)),
  );

  /// Active Best Seller dishes explicitly selected in the Admin panel, open meal-time dishes first.
  List<FoodModel> get bestSellerFoods => _prioritizeAvailableFirst(
    _foods.where((f) => f.isBestSeller && isDishEnabled(f)),
  );

  List<FoodModel> get recommendedFoods =>
      activeFoods.where((f) => f.isRecommended).toList(growable: false);

  List<MealTimeSlot> get openMealTimes {
    final now = _currentTime;
    return _mealTimes.where((m) => m.isOpenAt(now)).toList(growable: false);
  }

  List<MealTimeSlot> get closedMealTimes {
    final now = _currentTime;
    return _mealTimes.where((m) => !m.isOpenAt(now)).toList(growable: false);
  }

  String get servingSummary {
    final open = openMealTimes;
    if (open.isEmpty) {
      final firstClosed =
          closedMealTimes.isNotEmpty ? closedMealTimes.first : null;
      return firstClosed?.closedMessage() ?? 'Kitchen is currently closed';
    }
    return 'Now Serving: ${open.map((s) => '${s.name} (${s.formattedWindow})').join(' • ')}';
  }

  String? get closedMealsNotice {
    final closed = closedMealTimes
        .where((m) => m.id == 'breakfast' || m.id == 'lunch' || m.id == 'dinner')
        .toList();
    if (closed.isEmpty) return null;
    return closed.first.closedMessage();
  }

  FoodModel? findFoodById(String id) {
    for (final food in _foods) {
      if (food.id == id) return food;
    }
    return DummyFoodData.findById(id);
  }

  CategoryModel? findCategoryByNameOrId(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final normalized = value.trim().toLowerCase();
    for (final cat in categories) {
      if (cat.id.toLowerCase() == normalized ||
          cat.name.toLowerCase() == normalized) {
        return cat;
      }
    }
    return null;
  }

  List<FoodModel> filterFoods({
    FoodType? foodType,
    String category = 'All',
    String query = '',
    bool includeClosed = false,
  }) {
    final normalizedCategory = category.trim().toLowerCase();
    final normalizedQuery = query.trim().toLowerCase();
    final source = includeClosed
        ? _foods.where(isDishEnabled).toList(growable: false)
        : activeFoods;

    return source.where((food) {
      if (foodType != null && food.foodType != foodType) return false;
      if (normalizedCategory.isNotEmpty && normalizedCategory != 'all') {
        final matchesCategory =
            food.category.toLowerCase() == normalizedCategory ||
            food.categoryId.toLowerCase() == normalizedCategory;
        if (!matchesCategory) return false;
      }
      if (normalizedQuery.isNotEmpty) {
        final matchesQuery =
            food.name.toLowerCase().contains(normalizedQuery) ||
            food.description.toLowerCase().contains(normalizedQuery) ||
            food.category.toLowerCase().contains(normalizedQuery);
        if (!matchesQuery) return false;
      }
      return true;
    }).toList();
  }

  List<FoodModel> searchFoods(
    String query, {
    FoodType? foodType,
    bool includeClosed = true,
  }) {
    final normalized = query.trim();
    if (normalized.isEmpty) return const [];
    return filterFoods(
      foodType: foodType,
      query: normalized,
      includeClosed: includeClosed,
    );
  }

  Future<void> refreshAvailabilityOnly() async {
    try {
      final availability = await ApiService.fetchMealAvailability();
      if (availability.meals.isNotEmpty) {
        _mealTimes = availability.meals;
      }
      _serverTimeIst = availability.serverTimeIst;
      _isBackendConnected = true;
      _errorMessage = null;
      notifyListeners();
    } catch (_) {
      // Re-evaluate local IST clock even if backend is offline
      _errorMessage =
          'Could not refresh live menu hours. Showing latest saved schedule.';
      notifyListeners();
    }
  }

  Future<void> refreshMenu({bool showLoader = true}) async {
    if (showLoader) {
      _isLoading = true;
      notifyListeners();
    }
    try {
      final payload = await ApiService.fetchMenuCatalog(includeOutOfTime: true);
      _categories = payload.categories;
      _foods = payload.products;
      if (payload.mealTimes.isNotEmpty) {
        _mealTimes = payload.mealTimes;
      }
      if (payload.hasCouponsField) {
        _coupons = payload.coupons;
        _hasServerCoupons = true;
      }
      _serverTimeIst = payload.serverTimeIst;
      _isBackendConnected = true;
      _hasLoadedOnce = true;
      _errorMessage = null;
    } catch (_) {
      // Keep local fallback when backend server is unreachable
      _isBackendConnected = false;
      _hasLoadedOnce = true;
      _errorMessage =
          'Unable to reach kitchen server. Showing latest saved menu hours.';
    } finally {
      if (showLoader) {
        _isLoading = false;
      }
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _refreshTimer?.cancel();
    _clockTimer?.cancel();
    super.dispose();
  }
}
