import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/widgets/food/veg_nonveg_indicator.dart';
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
    'mealTimeIds': ['lunch', 'dinner'],
    'isAvailable': true,
    'isPopular': popular,
    'isRecommended': recommended,
  };
}

void main() {
  testWidgets(
    'Recommended Dishes renders 2x3 grid (6 dishes) below Food Categories, supports Add to Cart, See All, and Admin updates',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
        ApiService.setDioForTesting(null);
      });

      var adminProducts = <Map<String, dynamic>>[
        for (int i = 1; i <= 7; i++) _productJson(i, recommended: true),
        _productJson(8, recommended: false, popular: true),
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

      // Section ordering: Food Categories -> Recommended Dishes -> Popular Dishes
      final catY = tester.getTopLeft(find.text('Food Categories')).dy;
      final recY = tester.getTopLeft(find.text('Recommended Dishes')).dy;
      expect(catY, lessThan(recY));

      // Exactly 6 RecommendedDishCard items on Home (even though 7 exist in backend)
      expect(find.byType(RecommendedDishCard), findsNWidgets(6));
      expect(find.text('Chef Special 1'), findsOneWidget);
      expect(find.text('Chef Special 6'), findsOneWidget);
      expect(find.text('Chef Special 7'), findsNothing);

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

      // Tap "See All" on Recommended Dishes -> shows all 7 recommended dishes
      final recSeeAll = find.descendant(
        of: find.ancestor(
          of: find.text('Recommended Dishes'),
          matching: find.byType(Column),
        ),
        matching: find.text('See All'),
      );
      await tester.tap(recSeeAll.first);
      await tester.pumpAndSettle();

      expect(find.text('Recommended Dishes (7)'), findsOneWidget);
      expect(find.text('Chef Special 7'), findsOneWidget);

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
}
