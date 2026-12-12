import 'package:flutter/foundation.dart';

import '../data/dummy_category_data.dart';
import '../data/dummy_food_data.dart';
import '../models/category_model.dart';
import '../models/food_model.dart';
import '../models/meal_time_model.dart';
import '../services/api_service.dart';

/// Holds live menu, categories, and meal times synced from the backend/Supabase,
/// falling back cleanly to local seed data if the server is offline.
class MenuProvider extends ChangeNotifier {
  MenuProvider({
    bool autoLoad = true,
    this.enforceMealTime = true,
  }) {
    if (autoLoad) {
      refreshMenu();
    }
  }

  final bool enforceMealTime;

  List<CategoryModel> _categories = List.of(DummyCategoryData.categories);
  List<FoodModel> _foods = List.of(DummyFoodData.foods);
  List<MealTimeSlot> _mealTimes = List.of(MealTimeCatalog.slots);
  List<MealTimeSlot> _activeMealTimes = const [];
  bool _isLoading = false;
  bool _isBackendConnected = false;

  List<CategoryModel> get categories => _categories;
  List<MealTimeSlot> get mealTimes => _mealTimes;
  bool get isLoading => _isLoading;
  bool get isBackendConnected => _isBackendConnected;

  List<FoodModel> get activeFoods {
    if (!enforceMealTime) {
      return _foods;
    }
    if (_isBackendConnected) {
      // /api/products already filters by live meal time windows from the backend/Supabase
      return _foods;
    }
    final now = DateTime.now();
    return _foods.where((f) => f.isAvailableNow(now)).toList(growable: false);
  }

  List<FoodModel> get popularFoods =>
      activeFoods.where((f) => f.isPopular).toList(growable: false);

  List<FoodModel> get bestSellerFoods =>
      activeFoods.where((f) => f.isBestSeller).toList(growable: false);

  List<FoodModel> get recommendedFoods =>
      activeFoods.where((f) => f.isRecommended).toList(growable: false);

  List<MealTimeSlot> get openMealTimes {
    if (_isBackendConnected) {
      return _activeMealTimes;
    }
    return _mealTimes.where((m) => m.isOpenAt()).toList(growable: false);
  }

  String get servingSummary {
    final open = openMealTimes;
    if (open.isEmpty) {
      final firstSlot = _mealTimes.isNotEmpty ? _mealTimes.first : null;
      return firstSlot != null
          ? 'Kitchen Closed • ${firstSlot.name} opens at ${firstSlot.formattedWindow.split('–').first.trim()}'
          : 'Kitchen Closed right now';
    }
    return 'Now Serving: ${open.map((s) => '${s.name} (${s.formattedWindow})').join(' • ')}';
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
    for (final cat in _categories) {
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
  }) {
    final normalizedCategory = category.trim().toLowerCase();
    final normalizedQuery = query.trim().toLowerCase();

    return activeFoods.where((food) {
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

  List<FoodModel> searchFoods(String query, {FoodType? foodType}) {
    final normalized = query.trim();
    if (normalized.isEmpty) return const [];
    return filterFoods(foodType: foodType, query: normalized);
  }

  Future<void> refreshMenu() async {
    _isLoading = true;
    notifyListeners();
    try {
      final payload = await ApiService.fetchMenuCatalog();
      if (payload.categories.isNotEmpty) {
        _categories = payload.categories;
      }
      _foods = payload.products;
      if (payload.mealTimes.isNotEmpty) {
        _mealTimes = payload.mealTimes;
      }
      _activeMealTimes = payload.activeMealTimes;
      _isBackendConnected = true;
    } catch (_) {
      // Keep local fallback when backend server is unreachable
      _isBackendConnected = false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}
