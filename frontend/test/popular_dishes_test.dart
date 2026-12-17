import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/models/category_model.dart';
import 'package:food_delivery_app/models/food_model.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/widgets/home/popular_dishes_grid.dart';

class _DynamicMenuAdapter implements HttpClientAdapter {
  _DynamicMenuAdapter(this.payloadBuilder);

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
    final data = payloadBuilder();
    return ResponseBody.fromString(
      _encodeJson(data),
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
  if (value is List) {
    return '[${value.map(_encodeJson).join(',')}]';
  }
  if (value is Map) {
    final entries = value.entries
        .map((e) => '${_encodeJson(e.key.toString())}:${_encodeJson(e.value)}')
        .join(',');
    return '{$entries}';
  }
  return '""';
}

FoodModel _makePopularDish(String id, String name, double price, String img) {
  return FoodModel(
    id: id,
    name: name,
    description: 'Fresh kitchen dish',
    price: price,
    rating: 4.8,
    ratingCount: 100,
    categoryId: 'biryani',
    category: 'Biryani',
    foodType: FoodType.veg,
    imageUrl: img,
    prepTime: '20 mins',
    isPopular: true,
    isAvailable: true,
  );
}

void main() {
  testWidgets(
    'PopularDishesGrid displays 2..4 dynamic items without fillers and caps at 4',
    (WidgetTester tester) async {
      final twoDishes = [
        _makePopularDish('p1', 'Uploaded Dish 1', 199, 'https://example.com/1.jpg'),
        _makePopularDish('p2', 'Uploaded Dish 2', 249, 'https://example.com/2.jpg'),
        _makePopularDish('p3', 'No Image Dish', 120, ''), // Excluded: no image
      ];

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: PopularDishesGrid(
                dishes: twoDishes,
                isLoading: false,
                onDishTap: (_) {},
              ),
            ),
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(PopularDishCard), findsNWidgets(2));
      expect(find.text('Uploaded Dish 1'), findsOneWidget);
      expect(find.text('₹199'), findsOneWidget);
      expect(find.text('Uploaded Dish 2'), findsOneWidget);
      expect(find.text('₹249'), findsOneWidget);
      expect(find.text('No Image Dish'), findsNothing);

      final sixDishes = [
        for (int i = 1; i <= 6; i++)
          _makePopularDish(
            'p$i',
            'Popular Item $i',
            150 + i * 10.0,
            'https://example.com/$i.jpg',
          ),
      ];

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: PopularDishesGrid(
                dishes: sixDishes,
                isLoading: false,
                onDishTap: (_) {},
              ),
            ),
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(PopularDishCard), findsNWidgets(4));
      expect(find.text('Popular Item 4'), findsOneWidget);
      expect(find.text('Popular Item 5'), findsNothing);
    },
  );

  testWidgets(
    'Home Page hides Popular Dishes and renders only selected Best Sellers and Recommended Dishes from Admin',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
        ApiService.setDioForTesting(null);
      });

      var adminProducts = <Map<String, dynamic>>[
        {
          'id': 'a1',
          'name': 'Admin Paneer Bowl',
          'description': 'Chef bowl',
          'price': 280,
          'rating': 4.8,
          'category_id': 'north_indian',
          'category': 'North Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/paneer.jpg',
          'prepTime': '20 mins',
          'isAvailable': true,
          'isPopular': true,
          'isRecommended': true,
          'isBestSeller': false,
        },
        {
          'id': 'a2',
          'name': 'Admin Masala Dosa',
          'description': 'Crispy dosa',
          'price': 140,
          'rating': 4.7,
          'category_id': 'south_indian',
          'category': 'South Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/dosa.jpg',
          'prepTime': '15 mins',
          'isAvailable': true,
          'isPopular': true,
          'isRecommended': true,
          'isBestSeller': true,
        },
      ];

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
      dio.httpClientAdapter = _DynamicMenuAdapter(() => {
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

      // Verify Popular Dishes is removed, while Recommended Dishes & selected Best Sellers render
      final catY = tester.getTopLeft(find.text('Food Categories')).dy;
      final recY = tester.getTopLeft(find.text('Recommended Dishes')).dy;
      expect(catY, lessThan(recY));
      expect(find.text('Popular Dishes'), findsNothing);
      expect(find.byType(PopularDishCard), findsNothing);

      expect(find.text('Admin Paneer Bowl'), findsOneWidget);
      expect(find.text('Admin Masala Dosa'), findsWidgets);

      final verticalScrollable = find.byWidgetPredicate(
        (w) => w is Scrollable && w.axis == Axis.vertical,
      );
      await tester.scrollUntilVisible(
        find.text('Best Sellers'),
        150,
        scrollable: verticalScrollable,
      );
      expect(find.text('Best Sellers'), findsOneWidget);
      expect(find.text('Chicken Biryani'), findsNothing);

      // Admin deletes a1, edits a2 price, and adds a3, a4, a5 -> reflects after refresh
      adminProducts = [
        {
          'id': 'a2',
          'name': 'Admin Ghee Dosa',
          'description': 'Crispy dosa',
          'price': 160,
          'rating': 4.9,
          'category_id': 'south_indian',
          'category': 'South Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/dosa_v2.jpg',
          'prepTime': '15 mins',
          'isAvailable': true,
          'isPopular': false,
          'isRecommended': true,
          'isBestSeller': true,
        },
        {
          'id': 'a3',
          'name': 'Admin Dish 3',
          'description': 'Fresh',
          'price': 210,
          'rating': 4.8,
          'category_id': 'north_indian',
          'category': 'North Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/3.jpg',
          'prepTime': '15 mins',
          'isAvailable': true,
          'isPopular': false,
          'isRecommended': true,
          'isBestSeller': false,
        },
        {
          'id': 'a4',
          'name': 'Admin Dish 4',
          'description': 'Fresh',
          'price': 220,
          'rating': 4.8,
          'category_id': 'north_indian',
          'category': 'North Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/4.jpg',
          'prepTime': '15 mins',
          'isAvailable': true,
          'isPopular': false,
          'isRecommended': true,
          'isBestSeller': false,
        },
        {
          'id': 'a5',
          'name': 'Admin Dish 5',
          'description': 'Fresh',
          'price': 230,
          'rating': 4.8,
          'category_id': 'north_indian',
          'category': 'North Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/5.jpg',
          'prepTime': '15 mins',
          'isAvailable': true,
          'isPopular': false,
          'isRecommended': true,
          'isBestSeller': false,
        },
        {
          'id': 'a6',
          'name': 'Admin Dish 6 Recommended',
          'description': 'Fresh',
          'price': 240,
          'rating': 4.8,
          'category_id': 'north_indian',
          'category': 'North Indian',
          'food_type': 'veg',
          'imageUrl': '/api/uploads/products/6.jpg',
          'prepTime': '15 mins',
          'isAvailable': true,
          'isPopular': false,
          'isRecommended': true,
          'isBestSeller': false,
        },
      ];

      // Jump back to top and pull down RefreshIndicator to trigger live refresh
      tester.state<ScrollableState>(verticalScrollable).position.jumpTo(0);
      await tester.pumpAndSettle();
      await tester.fling(
        find.byType(CustomScrollView),
        const Offset(0, 350),
        1000,
      );
      await tester.pumpAndSettle();

      expect(find.text('Popular Dishes'), findsNothing);
      expect(find.text('Admin Paneer Bowl'), findsNothing);
      expect(find.text('Admin Ghee Dosa'), findsWidgets);
      expect(find.text('₹160'), findsWidgets);
      expect(find.text('Admin Dish 6 Recommended'), findsOneWidget);
    },
  );
}
