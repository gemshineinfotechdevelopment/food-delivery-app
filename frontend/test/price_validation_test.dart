import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/services/session_store.dart';

class _PriceValidationAdapter implements HttpClientAdapter {
  double currentDbDosaPrice = 149;
  int rejectCount = 0;
  final List<double> submittedTotals = [];
  final List<double> storedOrderTotals = [];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path.contains('/api/auth/send-otp')) {
      return ResponseBody.fromString(
        '{"sent":true,"phoneKey":"9876543210","formattedPhone":"+91 98765 43210","attemptCount":0,"remainingAttemptsBeforeLock":4,"locked":false,"lockRemainingSeconds":0,"resendCooldownSeconds":0}',
        200,
        headers: {Headers.contentTypeHeader: ['application/json']},
      );
    }

    if (options.path.contains('/api/auth/verify-otp')) {
      return ResponseBody.fromString(
        '{"authenticated":true,"isNewUser":false,"user":{"id":"CUST-9876543210","phoneKey":"9876543210","phone":"+91 98765 43210","name":"Priya Nair","email":""}}',
        200,
        headers: {Headers.contentTypeHeader: ['application/json']},
      );
    }

    if (options.path.contains('/api/customers/profile')) {
      return ResponseBody.fromString(
        '{"found":true,"customer":{"name":"Priya Nair","phone":"+91 98765 43210","addresses":["12th Main, Indiranagar"]}}',
        200,
        headers: {Headers.contentTypeHeader: ['application/json']},
      );
    }

    if (options.path.contains('/api/products')) {
      return ResponseBody.fromString(
        jsonEncode({
          'products': [
            {
              'id': 'f3',
              'name': 'Dosa',
              'description': 'Crisp masala dosa',
              'price': currentDbDosaPrice,
              'rating': 4.8,
              'category_id': 'dosa',
              'category': 'Dosa',
              'food_type': 'veg',
              'isVeg': true,
              'mealTimeIds': ['breakfast', 'lunch', 'dinner'],
              'mealTimes': ['Breakfast', 'Lunch', 'Dinner'],
              'imageUrl': '',
              'prepTime': '15 mins',
              'isAvailable': true,
              'isActive': true,
              'isPopular': true,
              'isBestSeller': false,
              'isRecommended': true,
            },
          ],
          'categories': [
            {
              'id': 'dosa',
              'name': 'Dosa',
              'description': 'Crispy Dosas',
              'imageUrl': '',
              'mealTimeIds': ['breakfast', 'lunch', 'dinner'],
              'mealTimes': ['Breakfast', 'Lunch', 'Dinner'],
              'isActive': true,
              'productCount': 1,
            },
          ],
          'mealTimes': [
            {
              'id': 'lunch',
              'name': 'Lunch',
              'startTime': '00:00',
              'endTime': '23:59',
              'isActive': true,
              'manualOverride': 'enabled',
              'isOpenNow': true,
              'statusMessage': 'Lunch is open',
            },
          ],
          'activeMealTimes': [],
        }),
        200,
        headers: {Headers.contentTypeHeader: ['application/json']},
      );
    }

    if (options.path.contains('/api/orders')) {
      final map = options.data is Map
          ? Map<String, dynamic>.from(options.data as Map)
          : <String, dynamic>{};
      final items = (map['items'] as List? ?? const []).cast<Map>();
      final firstItem = items.first;
      final qty = (firstItem['quantity'] as num).toInt();
      final clientItemPrice = (firstItem['price'] as num).toDouble();
      final clientTotal = (map['totalAmount'] as num).toDouble();
      submittedTotals.add(clientTotal);

      final subtotal = currentDbDosaPrice * qty;
      final delivery = subtotal >= 299 ? 0.0 : 35.0;
      final tax = subtotal * 0.05;
      final serverTotal =
          ((subtotal + delivery + tax) * 100).roundToDouble() / 100;

      if ((clientItemPrice - currentDbDosaPrice).abs() > 0.01 ||
          (clientTotal - serverTotal).abs() > 0.5) {
        rejectCount += 1;
        return ResponseBody.fromString(
          jsonEncode({
            'error':
                'Order price mismatch detected. Actual PostgreSQL total is ₹${serverTotal.toStringAsFixed(2)}.',
            'priceMismatch': true,
            'serverPricing': {
              'subtotal': subtotal,
              'deliveryCharge': delivery,
              'tax': tax,
              'discount': 0,
              'totalAmount': serverTotal,
            },
          }),
          409,
          headers: {Headers.contentTypeHeader: ['application/json']},
        );
      }

      storedOrderTotals.add(serverTotal);
      return ResponseBody.fromString(
        jsonEncode({
          'order': {
            'id': map['id'],
            'totalAmount': serverTotal,
            'status': 'confirmed',
          },
          'serverPricing': {
            'subtotal': subtotal,
            'deliveryCharge': delivery,
            'tax': tax,
            'discount': 0,
            'totalAmount': serverTotal,
          },
        }),
        201,
        headers: {Headers.contentTypeHeader: ['application/json']},
      );
    }

    return ResponseBody.fromString(
      '{}',
      200,
      headers: {Headers.contentTypeHeader: ['application/json']},
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  tearDown(() {
    ApiService.setDioForTesting(null);
  });

  testWidgets(
    'Server-side price validation syncs admin PostgreSQL price updates to Cart and Checkout',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final adapter = _PriceValidationAdapter();
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'))
        ..httpClientAdapter = adapter;
      ApiService.setDioForTesting(dio);

      final store = InMemorySessionStore();
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 18, 12, 0),
        ),
      );
      await tester.pumpAndSettle();

      // Log in
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();

      // Add Dosa at initial PostgreSQL price ₹149
      final verticalScrollable = find.byWidgetPredicate(
        (w) => w is Scrollable && w.axis == Axis.vertical,
      );
      await tester.scrollUntilVisible(
        find.text('Recommended Dishes'),
        150,
        scrollable: verticalScrollable,
      );
      await tester.drag(verticalScrollable, const Offset(0, -120));
      await tester.pumpAndSettle();
      await tester.tap(find.text('ADD').first);
      await tester.pumpAndSettle();

      await tester.tap(find.text('View Cart'));
      await tester.pumpAndSettle();
      expect(find.text('₹149'), findsWidgets);

      // Admin updates Dosa price in PostgreSQL to ₹199 while customer proceeds to Checkout
      adapter.currentDbDosaPrice = 199;

      await tester.tap(find.text('Proceed to Checkout'));
      await tester.pumpAndSettle();

      // Checkout refreshes live PostgreSQL price -> ₹199 + ₹35 delivery + ₹9.95 GST = ₹243.95
      expect(find.text('Place Order • ₹243.95'), findsOneWidget);

      await tester.tap(find.text('Place Order • ₹243.95'));
      await tester.pumpAndSettle();

      expect(adapter.storedOrderTotals, equals([243.95]));

      // Tampered client price / totalAmount is rejected by server price validation
      OrderRejectedException? rejected;
      await tester.runAsync(() async {
        try {
          await ApiService.submitOrder(
            id: 'SC-TAMPERED',
            customerName: 'Priya Nair',
            customerPhone: '+91 98765 43210',
            itemsSummary: 'Dosa × 1',
            totalAmount: 1,
            paymentMethod: 'Cash on Delivery',
            orderDate: 'Just now',
            items: [
              {'foodId': 'f3', 'name': 'Dosa', 'quantity': 1, 'price': 1},
            ],
          );
        } on OrderRejectedException catch (e) {
          rejected = e;
        }
      });
      expect(rejected, isNotNull);
      expect(rejected!.isPriceMismatch, isTrue);
      expect(rejected!.serverTotalAmount, equals(243.95));
      expect(adapter.rejectCount, equals(1));
    },
  );
}
