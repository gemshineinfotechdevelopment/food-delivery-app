import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../data/dummy_food_data.dart';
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
    this.coupons = const [],
    this.hasCouponsField = false,
    this.serverTimeIst,
  });

  final List<FoodModel> products;
  final List<CategoryModel> categories;
  final List<MealTimeSlot> mealTimes;
  final List<MealTimeSlot> activeMealTimes;
  final List<CouponModel> coupons;
  final bool hasCouponsField;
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
  const OrderRejectedException(
    this.message, {
    this.isPriceMismatch = false,
    this.serverTotalAmount,
  });

  final String message;
  final bool isPriceMismatch;
  final double? serverTotalAmount;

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
  const AuthRejectedException(
    this.message, {
    this.attemptCount = 0,
    this.remainingAttemptsBeforeLock = 4,
    this.locked = false,
    this.lockedUntil,
    this.lockRemainingSeconds = 0,
    this.resendAvailableAt,
    this.resendCooldownSeconds = 0,
    this.expired = false,
    this.serverTime,
  });

  final String message;
  final int attemptCount;
  final int remainingAttemptsBeforeLock;
  final bool locked;
  final DateTime? lockedUntil;
  final int lockRemainingSeconds;
  final DateTime? resendAvailableAt;
  final int resendCooldownSeconds;
  final bool expired;
  final DateTime? serverTime;

  @override
  String toString() => message;
}

/// Centralized Dio HTTP client connecting the Flutter app to the Next.js + Supabase backend.
class ApiService {
  const ApiService._();

  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String _prodBaseUrl = 'https://food-delivery-app-cbz2.vercel.app';

  static String get baseUrl {
    if (_envBaseUrl.trim().isNotEmpty) {
      return _envBaseUrl.trim().replaceAll(RegExp(r'/$'), '');
    }
    if (kReleaseMode) {
      return _prodBaseUrl;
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
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 20),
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

    final rawCoupons = (decoded['coupons'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(CouponModel.fromJson)
        .where((c) => c.code.isNotEmpty)
        .toList();

    return MenuCatalogPayload(
      products: rawProducts,
      categories: rawCategories,
      mealTimes: rawMealTimes,
      activeMealTimes: rawActiveMealTimes,
      coupons: rawCoupons,
      hasCouponsField: decoded.containsKey('coupons'),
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

  static Future<
      ({String? orderId, double? totalAmount, String? orderDate, String? status})?>
      submitOrder({
    required String id,
    required String customerName,
    required String customerPhone,
    String? deliveryAddress,
    required String itemsSummary,
    required double totalAmount,
    required String paymentMethod,
    required String orderDate,
    String? couponCode,
    List<Map<String, dynamic>> items = const [],
  }) async {
    try {
      final response = await client.post<Map<String, dynamic>>(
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
          if (couponCode != null && couponCode.trim().isNotEmpty)
            'couponCode': couponCode.trim(),
          if (items.isNotEmpty) 'items': items,
        },
        options: Options(
          headers: const {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        ),
      );
      final data = response.data;
      final serverPricing = data?['serverPricing'];
      final orderMap = data?['order'];
      final serverOrderId = orderMap is Map && orderMap['id'] != null
          ? orderMap['id'].toString().trim()
          : null;
      final serverOrderDate = orderMap is Map && orderMap['orderDate'] != null
          ? orderMap['orderDate'].toString().trim()
          : null;
      final serverStatus = orderMap is Map && orderMap['status'] != null
          ? orderMap['status'].toString().trim()
          : null;
      double? serverTotal;
      if (serverPricing is Map && serverPricing['totalAmount'] is num) {
        serverTotal = (serverPricing['totalAmount'] as num).toDouble();
      } else if (orderMap is Map && orderMap['totalAmount'] is num) {
        serverTotal = (orderMap['totalAmount'] as num).toDouble();
      }
      if (serverOrderId != null ||
          serverTotal != null ||
          serverOrderDate != null ||
          serverStatus != null) {
        return (
          orderId: (serverOrderId != null && serverOrderId.isNotEmpty)
              ? serverOrderId
              : null,
          totalAmount: serverTotal,
          orderDate: (serverOrderDate != null && serverOrderDate.isNotEmpty)
              ? serverOrderDate
              : null,
          status: (serverStatus != null && serverStatus.isNotEmpty)
              ? serverStatus
              : null,
        );
      }
      return null;
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      final data = e.response?.data;
      if (status != null &&
          (status == 409 || status == 400 || status == 403) &&
          data is Map &&
          data['error'] != null) {
        final serverPricing = data['serverPricing'];
        final serverTotal =
            serverPricing is Map && serverPricing['totalAmount'] is num
                ? (serverPricing['totalAmount'] as num).toDouble()
                : null;
        throw OrderRejectedException(
          data['error'].toString(),
          isPriceMismatch: data['priceMismatch'] == true,
          serverTotalAmount: serverTotal,
        );
      }
      rethrow;
    }
  }

  static Future<List<Map<String, dynamic>>> fetchOrdersByPhone(
    String rawPhone, {
    List<String> orderIds = const [],
  }) async {
    final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
    final cleanedIds =
        orderIds.map((id) => id.trim()).where((id) => id.isNotEmpty).toList();
    if (digits.length < 6 && cleanedIds.isEmpty) return const [];
    final response = await client.get<Map<String, dynamic>>(
      '/api/orders',
      queryParameters: {
        if (digits.length >= 6) 'phone': digits,
        if (cleanedIds.isNotEmpty) 'ids': cleanedIds.join(','),
      },
    );
    final list = response.data?['orders'];
    if (list is! List) return const [];
    return list
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList(growable: false);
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
      throwIfRejected(e);
      rethrow;
    }
  }

  /// Queries current OTP attempt count & lockout status from server time.
  static Future<Map<String, dynamic>> fetchOtpStatus(String rawPhone) async {
    try {
      final response = await client.get<Map<String, dynamic>>(
        '/api/auth/send-otp',
        queryParameters: {'phone': rawPhone},
      );
      return response.data ?? const <String, dynamic>{};
    } on DioException catch (e) {
      throwIfRejected(e);
      rethrow;
    }
  }

  /// Requests or resends an OTP on the backend (rate-limited, preserves lockout state).
  static Future<Map<String, dynamic>> sendServerOtp(
    String rawPhone, {
    bool resend = false,
  }) async {
    try {
      final response = await client.post<Map<String, dynamic>>(
        '/api/auth/send-otp',
        data: {'phone': rawPhone, 'resend': resend},
        options: Options(
          headers: const {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        ),
      );
      return response.data ?? const <String, dynamic>{};
    } on DioException catch (e) {
      throwIfRejected(e);
      rethrow;
    }
  }

  /// Validates the 6-digit OTP on the backend and enforces attempt limits & lockouts.
  static Future<CustomerUserModel> verifyServerOtp({
    required String phone,
    required String otp,
  }) async {
    try {
      final response = await client.post<Map<String, dynamic>>(
        '/api/auth/verify-otp',
        data: {'phone': phone, 'otp': otp},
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
          'Unexpected response while verifying OTP. Please try again.',
        );
      }

      return CustomerUserModel.fromJson(
        Map<String, dynamic>.from(rawUser),
        isNewUser: decoded['isNewUser'] == true,
      );
    } on DioException catch (e) {
      throwIfRejected(e);
      rethrow;
    }
  }

  static void throwIfRejected(DioException e) {
    final status = e.response?.statusCode;
    final data = e.response?.data;
    if (status != null && data is Map) {
      final message = (data['error'] ?? data['message'])?.toString();
      if (message != null && message.isNotEmpty) {
        final rawLockedUntil = data['lockedUntil']?.toString();
        final rawResendAvailableAt = data['resendAvailableAt']?.toString();
        final rawServerTime = data['serverTime']?.toString();
        throw AuthRejectedException(
          message,
          attemptCount: (data['attemptCount'] as num?)?.toInt() ?? 0,
          remainingAttemptsBeforeLock:
              (data['remainingAttemptsBeforeLock'] as num?)?.toInt() ?? 4,
          locked: data['locked'] == true,
          lockedUntil:
              rawLockedUntil != null ? DateTime.tryParse(rawLockedUntil) : null,
          lockRemainingSeconds:
              (data['lockRemainingSeconds'] as num?)?.toInt() ?? 0,
          resendAvailableAt: rawResendAvailableAt != null
              ? DateTime.tryParse(rawResendAvailableAt)
              : null,
          resendCooldownSeconds:
              (data['resendCooldownSeconds'] as num?)?.toInt() ?? 0,
          expired: data['expired'] == true,
          serverTime:
              rawServerTime != null ? DateTime.tryParse(rawServerTime) : null,
        );
      }
    }
  }
}
