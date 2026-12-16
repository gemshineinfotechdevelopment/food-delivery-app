import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../models/auth_user_model.dart';
import '../models/category_model.dart';
import '../models/food_model.dart';
import '../models/meal_time_model.dart';

class MenuCatalogPayload {
  const MenuCatalogPayload({
    required this.products,
    required this.categories,
    required this.mealTimes,
    required this.activeMealTimes,
    this.serverTimeIst,
  });

  final List<FoodModel> products;
  final List<CategoryModel> categories;
  final List<MealTimeSlot> mealTimes;
  final List<MealTimeSlot> activeMealTimes;
  final String? serverTimeIst;
}

class MealAvailabilityPayload {
  const MealAvailabilityPayload({
    required this.meals,
    required this.availableMeals,
    required this.unavailableMeals,
    required this.serverTimeIst,
  });

  final List<MealTimeSlot> meals;
  final List<MealTimeSlot> availableMeals;
  final List<MealTimeSlot> unavailableMeals;
  final String serverTimeIst;
}

class OrderRejectedException implements Exception {
  const OrderRejectedException(this.message);

  final String message;

  @override
  String toString() => message;
}

class CustomerProfilePayload {
  const CustomerProfilePayload({
    required this.found,
    required this.name,
    required this.phone,
    required this.addresses,
  });

  final bool found;
  final String name;
  final String phone;
  final List<String> addresses;
}

class AuthRejectedException implements Exception {
  const AuthRejectedException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Centralized Dio HTTP client connecting the Flutter app to the Next.js + Supabase backend.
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

  static String resolveMediaUrl(String rawUrl) {
    final trimmed = rawUrl.trim();
    if (trimmed.startsWith('/')) {
      return '$baseUrl$trimmed';
    }
    return trimmed;
  }

  static Dio? _customDio;

  static Dio get client => _customDio ?? _defaultDio;

  static final Dio _defaultDio = Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 6),
      receiveTimeout: const Duration(seconds: 6),
      headers: const {'Accept': 'application/json'},
    ),
  );

  @visibleForTesting
  static void setDioForTesting(Dio? dio) {
    _customDio = dio;
  }

  static Future<MenuCatalogPayload> fetchMenuCatalog({
    bool includeOutOfTime = true,
  }) async {
    final response = await client.get<Map<String, dynamic>>(
      '/api/products',
      queryParameters: {
        if (includeOutOfTime) 'include_out_of_time': 'true',
      },
    );

    final decoded = response.data ?? const <String, dynamic>{};

    final rawProducts = (decoded['products'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map((item) {
          final rawImage = (item['imageUrl'] ?? '').toString();
          if (rawImage.trim().startsWith('/')) {
            return FoodModel.fromJson({
              ...item,
              'imageUrl': resolveMediaUrl(rawImage),
            });
          }
          return FoodModel.fromJson(item);
        })
        .toList();

    final rawCategories = (decoded['categories'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map((item) {
          final rawImage =
              (item['imageUrl'] ?? item['image_url'] ?? '').toString();
          if (rawImage.trim().startsWith('/')) {
            return CategoryModel.fromJson({
              ...item,
              'imageUrl': resolveMediaUrl(rawImage),
            });
          }
          return CategoryModel.fromJson(item);
        })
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
      serverTimeIst: decoded['serverTimeIst']?.toString(),
    );
  }

  static Future<MealAvailabilityPayload> fetchMealAvailability() async {
    final response =
        await client.get<Map<String, dynamic>>('/api/meals/availability');
    final decoded = response.data ?? const <String, dynamic>{};

    final meals = (decoded['meals'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(MealTimeSlot.fromJson)
        .toList();
    final availableMeals =
        (decoded['availableMeals'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(MealTimeSlot.fromJson)
            .toList();
    final unavailableMeals =
        (decoded['unavailableMeals'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(MealTimeSlot.fromJson)
            .toList();

    return MealAvailabilityPayload(
      meals: meals,
      availableMeals: availableMeals,
      unavailableMeals: unavailableMeals,
      serverTimeIst: (decoded['serverTimeIst'] ?? '').toString(),
    );
  }

  static Future<CustomerProfilePayload> fetchCustomerProfile(
    String phone,
  ) async {
    final response = await client.get<Map<String, dynamic>>(
      '/api/customers/profile',
      queryParameters: {'phone': phone},
    );
    final decoded = response.data ?? const <String, dynamic>{};
    final rawCustomer = decoded['customer'];
    final map = rawCustomer is Map<String, dynamic>
        ? rawCustomer
        : const <String, dynamic>{};
    final rawAddrs = map['addresses'];
    final addresses = rawAddrs is List
        ? rawAddrs
            .map((e) => e.toString().trim())
            .where((e) => e.isNotEmpty)
            .toList(growable: false)
        : const <String>[];

    return CustomerProfilePayload(
      found: decoded['found'] == true,
      name: (map['name'] ?? '').toString().trim(),
      phone: (map['phone'] ?? phone).toString().trim(),
      addresses: addresses,
    );
  }

  static Future<void> saveCustomerProfile({
    required String phone,
    String? name,
    List<String>? addresses,
  }) async {
    await client.put<Map<String, dynamic>>(
      '/api/customers/profile',
      data: {
        'phone': phone,
        'name': ?name,
        'addresses': ?addresses,
      },
      options: Options(
        headers: const {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      ),
    );
  }

  static Future<void> submitOrder({
    required String id,
    required String customerName,
    required String customerPhone,
    String? deliveryAddress,
    required String itemsSummary,
    required double totalAmount,
    required String paymentMethod,
    required String orderDate,
    List<Map<String, dynamic>> items = const [],
  }) async {
    try {
      await client.post<Map<String, dynamic>>(
        '/api/orders',
        data: {
          'id': id,
          'customerName': customerName,
          'customerPhone': customerPhone,
          if (deliveryAddress != null && deliveryAddress.trim().isNotEmpty)
            'deliveryAddress': deliveryAddress.trim(),
          'itemsSummary': itemsSummary,
          'totalAmount': totalAmount,
          'paymentMethod': paymentMethod,
          'orderDate': orderDate,
          if (items.isNotEmpty) 'items': items,
        },
        options: Options(
          headers: const {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        ),
      );
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      final data = e.response?.data;
      if (status != null &&
          (status == 409 || status == 400) &&
          data is Map &&
          data['error'] != null) {
        throw OrderRejectedException(data['error'].toString());
      }
      rethrow;
    }
  }

  /// Checks whether [rawPhone] already exists in Supabase PostgreSQL or
  /// creates a new customer record without creating duplicate accounts.
  static Future<CustomerUserModel> authenticateCustomerWithPhone(
    String rawPhone,
  ) async {
    try {
      final response = await client.post<Map<String, dynamic>>(
        '/api/auth/customer-login',
        data: {'phone': rawPhone},
        options: Options(
          headers: const {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        ),
      );

      final decoded = response.data ?? const <String, dynamic>{};
      final rawUser = decoded['user'];
      if (rawUser is! Map) {
        throw const AuthRejectedException(
          'Unexpected response while logging in. Please try again.',
        );
      }

      return CustomerUserModel.fromJson(
        Map<String, dynamic>.from(rawUser),
        isNewUser: decoded['isNewUser'] == true,
      );
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      final data = e.response?.data;
      if (status != null && data is Map && data['error'] != null) {
        throw AuthRejectedException(data['error'].toString());
      }
      rethrow;
    }
  }
}
