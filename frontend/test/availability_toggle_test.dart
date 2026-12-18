import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/models/category_model.dart';
import 'package:food_delivery_app/models/food_model.dart';
import 'package:food_delivery_app/services/api_service.dart';

class _DynamicAvailabilityAdapter implements HttpClientAdapter {
  _DynamicAvailabilityAdapter(this.payloadBuilder);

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

void main() {
  test('CategoryModel and FoodModel default isActive to true', () {
    const category = CategoryModel(
      id: 'idly',
      name: 'Idly',
      imageUrl: '',
      icon: Icons.breakfast_dining_rounded,
      subtitle: 'Steamed',
    );
    const food = FoodModel(
      id: 'f15',
      name: 'Idly',
      description: 'Soft steamed',
      price: 99,
      rating: 4.8,
      ratingCount: 100,
      categoryId: 'idly',
      category: 'Idly',
      foodType: FoodType.veg,
      imageUrl: 'https://example.com/idly.jpg',
      prepTime: '12 mins',
    );

    expect(category.isActive, isTrue);
    expect(food.isActive, isTrue);
    expect(food.isAvailable, isTrue);
  });

  testWidgets(
    'OFF category hides all its dishes and OFF dish hides only that dish across Home, Categories, and Search',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
        ApiService.setDioForTesting(null);
      });

      var dosaCategoryActive = false; // Dosa category is OFF
      var chickenBiryaniActive = false; // Individual Biryani dish is OFF
      var vegBiryaniActive = true; // Another Biryani dish stays ON

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
      dio.httpClientAdapter = _DynamicAvailabilityAdapter(() => {
            'categories': [
              {
                'id': 'biryani',
                'name': 'Biryani',
                'subtitle': 'Dum biryani',
                'imageUrl': 'https://example.com/cat_biryani.jpg',
                'isActive': true,
              },
              {
                'id': 'dosa',
                'name': 'Dosa',
                'subtitle': 'Crispy dosas',
                'imageUrl': 'https://example.com/cat_dosa.jpg',
                'isActive': dosaCategoryActive,
              },
            ],
            'products': [
              {
                'id': 'f_chicken_biryani',
                'name': 'Chicken Biryani',
                'description': 'Dum biryani',
                'price': 329,
                'rating': 4.9,
                'category_id': 'biryani',
                'category': 'Biryani',
                'food_type': 'non-veg',
                'imageUrl': 'https://example.com/chicken_biryani.jpg',
                'prepTime': '25 mins',
                'mealTimeIds': ['lunch', 'dinner'],
                'isAvailable': chickenBiryaniActive,
                'isActive': chickenBiryaniActive,
                'isPopular': true,
                'isRecommended': true,
              },
              {
                'id': 'f_veg_biryani',
                'name': 'Veg Biryani',
                'description': 'Veg dum biryani',
                'price': 249,
                'rating': 4.8,
                'category_id': 'biryani',
                'category': 'Biryani',
                'food_type': 'veg',
                'imageUrl': 'https://example.com/veg_biryani.jpg',
                'prepTime': '22 mins',
                'mealTimeIds': ['lunch', 'dinner'],
                'isAvailable': vegBiryaniActive,
                'isActive': vegBiryaniActive,
                'isPopular': true,
                'isRecommended': true,
              },
              {
                'id': 'f_masala_dosa',
                'name': 'Masala Dosa',
                'description': 'Crispy ghee dosa',
                'price': 149,
                'rating': 4.7,
                'category_id': 'dosa',
                'category': 'Dosa',
                'food_type': 'veg',
                'imageUrl': 'https://example.com/masala_dosa.jpg',
                'prepTime': '15 mins',
                'mealTimeIds': ['breakfast', 'dinner'],
                'isAvailable': true,
                'isActive': true,
                'isPopular': true,
                'isRecommended': true,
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

      // Home: Dosa category & Masala Dosa hidden (category OFF); Chicken Biryani hidden (dish OFF); Veg Biryani visible
      expect(find.text('Dosa'), findsNothing);
      expect(find.text('Masala Dosa'), findsNothing);
      expect(find.text('Chicken Biryani'), findsNothing);
      expect(find.text('Biryani'), findsOneWidget);
      expect(find.text('Veg Biryani'), findsWidgets);

      // Search: neither Chicken Biryani nor Masala Dosa appear when searching
      await tester.tap(find.byKey(const Key('home_search_icon_button')));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Biryani');
      await tester.pumpAndSettle();
      expect(find.text('Chicken Biryani'), findsNothing);
      expect(find.text('Veg Biryani'), findsOneWidget);

      await tester.enterText(find.byType(TextField), 'Dosa');
      await tester.pumpAndSettle();
      expect(find.text('Masala Dosa'), findsNothing);

      await tester.tap(find.byTooltip('Close search'));
      await tester.pumpAndSettle();

      // Admin turns Dosa category & Chicken Biryani back ON -> pull-to-refresh brings preserved data back
      dosaCategoryActive = true;
      chickenBiryaniActive = true;

      await tester.fling(
        find.byType(CustomScrollView),
        const Offset(0, 350),
        1000,
      );
      await tester.pumpAndSettle();

      expect(find.text('Dosa'), findsOneWidget);
      expect(find.text('Chicken Biryani'), findsWidgets);
      expect(find.text('Masala Dosa'), findsWidgets);
    },
  );
}
