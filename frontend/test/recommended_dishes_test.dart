import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/widgets/food/veg_nonveg_indicator.dart';
import 'package:food_delivery_app/widgets/home/food_card.dart';
import 'package:food_delivery_app/widgets/home/recommended_dishes_grid.dart';

class _MockRecommendedAdapter implements HttpClientAdapter {
  _MockRecommendedAdapter(this.payloadBuilder);

  final Map<String, dynamic> Function() payloadBuilder;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path.contains('/api/auth/send-otp')) {
      return ResponseBody.fromString(
        '{"sent":true,"phoneKey":"9876543210","formattedPhone":"+91 98765 43210","demoOtp":"123456","attemptCount":0,"remainingAttemptsBeforeLock":4,"locked":false,"lockRemainingSeconds":0}',
        200,
        headers: {
          Headers.contentTypeHeader: ['application/json'],
        },
      );
    }
    if (options.path.contains('/api/auth/verify-otp') ||
        options.path.contains('/api/auth/customer-login')) {
      return ResponseBody.fromString(
        '{"authenticated":true,"isNewUser":false,"user":{"id":"CUST-9876543210","phoneKey":"9876543210","phone":"+91 98765 43210","name":"Guest 3210","email":""}}',
        200,
        headers: {
          Headers.contentTypeHeader: ['application/json'],
        },
      );
    }
    return ResponseBody.fromString(
      _encodeJson(payloadBuilder()),
      200,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

String _encodeJson(Object? value) {
  if (value == null) return 'null';
  if (value is bool || value is num) return value.toString();
  if (value is String) {
    final escaped = value
        .replaceAll(r'\', r'\\')
        .replaceAll('"', r'\"')
        .replaceAll('\n', r'\n');
    return '"$escaped"';
  }
  if (value is List) return '[${value.map(_encodeJson).join(',')}]';
  if (value is Map) {
    return '{${value.entries.map((e) => '${_encodeJson(e.key.toString())}:${_encodeJson(e.value)}').join(',')}}';
  }
  return '""';
}

Map<String, dynamic> _productJson(
  int index, {
  bool recommended = true,
  bool popular = false,
  bool bestSeller = false,
  List<String> mealTimeIds = const ['lunch', 'dinner'],
  String? overrideName,
  double? overridePrice,
}) {
  return {
    'id': 'rec_$index',
    'name': overrideName ?? 'Chef Special $index',
    'description': 'Prepared fresh in house kitchen',
    'price': overridePrice ?? (180 + index * 20),
    'rating': 4.8,
    'category_id': 'north_indian',
    'category': 'North Indian',
    'food_type': index.isEven ? 'veg' : 'non-veg',
    'imageUrl': '/api/uploads/products/rec_$index.jpg',
    'prepTime': '20 mins',
    'mealTimeIds': mealTimeIds,
    'isAvailable': true,
    'isPopular': popular,
    'isBestSeller': bestSeller,
    'isRecommended': recommended,
  };
}

void main() {
  testWidgets(
    'Recommended Dishes caps at 10 dishes below Food Categories, supports Add to Cart, See All, Best Sellers selection, and Admin updates',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
        ApiService.setDioForTesting(null);
      });

      var adminProducts = <Map<String, dynamic>>[
        for (int i = 1; i <= 11; i++) _productJson(i, recommended: true),
        _productJson(12, recommended: false, popular: true),
      ];

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
      dio.httpClientAdapter = _MockRecommendedAdapter(() => {
            'products': adminProducts,
            'categories': [
              {
                'id': 'north_indian',
                'name': 'North Indian',
                'subtitle': 'Curries',
                'imageUrl': '',
              },
            ],
            'mealTimes': [
              {
                'id': 'breakfast',
                'name': 'Breakfast',
                'start_time': '07:00',
                'end_time': '11:00',
                'is_enabled': true,
              },
              {
                'id': 'lunch',
                'name': 'Lunch',
                'start_time': '12:00',
                'end_time': '16:00',
                'is_enabled': true,
              },
              {
                'id': 'dinner',
                'name': 'Dinner',
                'start_time': '19:00',
                'end_time': '23:00',
                'is_enabled': true,
              },
            ],
            'activeMealTimes': [],
          });
      ApiService.setDioForTesting(dio);

      // 1:00 PM IST -> Lunch is open so Add to Cart is enabled
      await tester.pumpWidget(
        FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 13, 0)),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField), '9876543210');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      // Section ordering: Food Categories -> Recommended Dishes (Popular Dishes removed)
      final catY = tester.getTopLeft(find.text('Food Categories')).dy;
      final recY = tester.getTopLeft(find.text('Recommended Dishes')).dy;
      expect(catY, lessThan(recY));
      expect(find.text('Popular Dishes'), findsNothing);

      // Exactly 10 RecommendedDishCard items on Home (even though 11 exist in backend)
      expect(find.byType(RecommendedDishCard), findsNWidgets(10));
      expect(find.text('Chef Special 1'), findsOneWidget);
      expect(find.text('Chef Special 10'), findsOneWidget);
      expect(find.text('Chef Special 11'), findsNothing);

      // Cards show Veg/Non-Veg indicator & Add to Cart button
      expect(
        find.descendant(
          of: find.byType(RecommendedDishCard).first,
          matching: find.byType(VegNonVegIndicator),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byType(RecommendedDishCard).first,
          matching: find.text('ADD'),
        ),
        findsOneWidget,
      );

      // Scroll first RecommendedDishCard's ADD button into view and tap it
      final firstAddBtn = find
          .descendant(
            of: find.byType(RecommendedDishCard).first,
            matching: find.text('ADD'),
          )
          .first;
      await tester.ensureVisible(firstAddBtn);
      await tester.pumpAndSettle();
      await tester.tap(firstAddBtn);
      await tester.pumpAndSettle();
      expect(
        find.descendant(
          of: find.byType(RecommendedDishCard).first,
          matching: find.text('1'),
        ),
        findsOneWidget,
      );

      // Scroll back to top before tapping See All
      final verticalScrollable = find.byWidgetPredicate(
        (w) => w is Scrollable && w.axis == Axis.vertical,
      );
      tester.state<ScrollableState>(verticalScrollable).position.jumpTo(0);
      await tester.pumpAndSettle();

      // Tap "See All" on Recommended Dishes -> shows all 11 recommended dishes
      final recSeeAll = find.descendant(
        of: find.ancestor(
          of: find.text('Recommended Dishes'),
          matching: find.byType(Column),
        ),
        matching: find.text('See All'),
      );
      await tester.tap(recSeeAll.first);
      await tester.pumpAndSettle();

      expect(find.text('Recommended Dishes (11)'), findsOneWidget);
      expect(find.text('Chef Special 11'), findsOneWidget);

      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();

      // Admin edits #1, removes #2, and replaces with #9
      adminProducts = [
        _productJson(1, overrideName: 'Royal Paneer Platter', overridePrice: 315),
        _productJson(3),
        _productJson(4),
        _productJson(5),
        _productJson(6),
        _productJson(9, overrideName: 'Chef Signature Biryani'),
      ];

      await tester.fling(
        find.byType(CustomScrollView),
        const Offset(0, 350),
        1000,
      );
      await tester.pumpAndSettle();

      expect(find.byType(RecommendedDishCard), findsNWidgets(6));
      expect(find.text('Royal Paneer Platter'), findsOneWidget);
      expect(find.text('₹315'), findsOneWidget);
      expect(find.text('Chef Signature Biryani'), findsOneWidget);
      expect(find.text('Chef Special 2'), findsNothing);
    },
  );

  testWidgets(
    'Recommended Dishes & Best Sellers put open Lunch dishes first and render closed meal cards in black & white without Currently Unavailable label',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
        ApiService.setDioForTesting(null);
      });

      final products = [
        _productJson(
          1,
          overrideName: 'Breakfast Idli',
          mealTimeIds: const ['breakfast'],
          recommended: true,
          bestSeller: true,
        ),
        _productJson(
          2,
          overrideName: 'Lunch Chicken Biryani',
          mealTimeIds: const ['lunch'],
          recommended: true,
          bestSeller: true,
        ),
        _productJson(
          3,
          overrideName: 'Dinner Mutton Curry',
          mealTimeIds: const ['dinner'],
          recommended: true,
          bestSeller: false,
        ),
      ];

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
      dio.httpClientAdapter = _MockRecommendedAdapter(() => {
            'products': products,
            'categories': [
              {
                'id': 'north_indian',
                'name': 'North Indian',
                'subtitle': 'Curries',
                'imageUrl': '',
              },
            ],
            'mealTimes': [
              {
                'id': 'breakfast',
                'name': 'Breakfast',
                'start_time': '07:00',
                'end_time': '11:00',
                'is_enabled': true,
              },
              {
                'id': 'lunch',
                'name': 'Lunch',
                'start_time': '12:00',
                'end_time': '16:00',
                'is_enabled': true,
              },
              {
                'id': 'dinner',
                'name': 'Dinner',
                'start_time': '19:00',
                'end_time': '23:00',
                'is_enabled': true,
              },
            ],
            'activeMealTimes': [],
          });
      ApiService.setDioForTesting(dio);

      // 1:00 PM IST -> Lunch is open; Breakfast & Dinner are closed
      await tester.pumpWidget(
        FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 13, 0)),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField), '9876543210');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      // Recommended Dishes: open Lunch dish renders FIRST (before Breakfast/Dinner)
      final firstRecCard = find.byType(RecommendedDishCard).first;
      expect(
        find.descendant(
          of: firstRecCard,
          matching: find.text('Lunch Chicken Biryani'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: firstRecCard,
          matching: find.byType(ColorFiltered),
        ),
        findsNothing,
      );

      // Unavailable Breakfast/Dinner Recommended cards are whole-card black & white without Currently Unavailable text
      final secondRecCard = find.byType(RecommendedDishCard).at(1);
      expect(
        find.descendant(
          of: secondRecCard,
          matching: find.text('Breakfast Idli'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: secondRecCard,
          matching: find.byType(ColorFiltered),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: secondRecCard,
          matching: find.text('Currently Unavailable'),
        ),
        findsNothing,
      );

      // Scroll to Best Sellers: Lunch dish is first (color) & Breakfast dish is second (black & white)
      final verticalScrollable = find.byWidgetPredicate(
        (w) => w is Scrollable && w.axis == Axis.vertical,
      );
      await tester.scrollUntilVisible(
        find.text('Best Sellers'),
        150,
        scrollable: verticalScrollable,
      );
      await tester.drag(verticalScrollable, const Offset(0, -140));
      await tester.pumpAndSettle();

      final firstBestSeller = find.byType(BestSellerCard).first;
      expect(
        find.descendant(
          of: firstBestSeller,
          matching: find.text('Lunch Chicken Biryani'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: firstBestSeller,
          matching: find.byType(ColorFiltered),
        ),
        findsNothing,
      );

      final secondBestSeller = find.byType(BestSellerCard).at(1);
      expect(
        find.descendant(
          of: secondBestSeller,
          matching: find.text('Breakfast Idli'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: secondBestSeller,
          matching: find.byType(ColorFiltered),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: secondBestSeller,
          matching: find.text('Currently Unavailable'),
        ),
        findsNothing,
      );
    },
  );
}
