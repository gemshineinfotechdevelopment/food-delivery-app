import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../models/category_model.dart';
import '../models/food_model.dart';
import '../models/meal_time_model.dart';

class MenuCatalogPayload {
  const MenuCatalogPayload({
    required this.products,
    required this.categories,
    required this.mealTimes,
    required this.activeMealTimes,
  });

  final List<FoodModel> products;
  final List<CategoryModel> categories;
  final List<MealTimeSlot> mealTimes;
  final List<MealTimeSlot> activeMealTimes;
}

/// Centralized HTTP client connecting the Flutter app to the Next.js + Supabase backend.
class ApiService {
  const ApiService._();

  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_envBaseUrl.trim().isNotEmpty) {
      return _envBaseUrl.trim().replaceAll(RegExp(r'/$'), '');
    }
    if (kIsWeb) {
      return 'http://localhost:3000';
    }
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000';
    }
    return 'http://localhost:3000';
  }

  static Future<MenuCatalogPayload> fetchMenuCatalog() async {
    final uri = Uri.parse('$baseUrl/api/products');
    final response = await http
        .get(uri, headers: const {'Accept': 'application/json'})
        .timeout(const Duration(seconds: 6));

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Backend responded with status ${response.statusCode}');
    }

    final decoded = jsonDecode(response.body) as Map<String, dynamic>;

    final rawProducts = (decoded['products'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(FoodModel.fromJson)
        .toList();

    final rawCategories = (decoded['categories'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(CategoryModel.fromJson)
        .toList();

    final rawMealTimes = (decoded['mealTimes'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(MealTimeSlot.fromJson)
        .toList();

    final rawActiveMealTimes =
        (decoded['activeMealTimes'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(MealTimeSlot.fromJson)
            .toList();

    return MenuCatalogPayload(
      products: rawProducts,
      categories: rawCategories,
      mealTimes: rawMealTimes,
      activeMealTimes: rawActiveMealTimes,
    );
  }

  static Future<void> submitOrder({
    required String id,
    required String customerName,
    required String customerPhone,
    required String itemsSummary,
    required double totalAmount,
    required String paymentMethod,
    required String orderDate,
  }) async {
    final uri = Uri.parse('$baseUrl/api/orders');
    await http
        .post(
          uri,
          headers: const {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: jsonEncode({
            'id': id,
            'customerName': customerName,
            'customerPhone': customerPhone,
            'itemsSummary': itemsSummary,
            'totalAmount': totalAmount,
            'paymentMethod': paymentMethod,
            'orderDate': orderDate,
          }),
        )
        .timeout(const Duration(seconds: 6));
  }
}
