import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/widgets/common/dish_skeleton.dart';
import 'package:food_delivery_app/widgets/home/food_card.dart';
import 'package:food_delivery_app/widgets/home/recommended_dishes_grid.dart';

class _DelayedMenuAdapter implements HttpClientAdapter {
  _DelayedMenuAdapter(this.menuCompleter);

  final Completer<ResponseBody> menuCompleter;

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
    if (options.path.contains('/api/products')) {
      return menuCompleter.future;
    }
    return ResponseBody.fromString(
      '{"meals":[]}',
      200,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  testWidgets(
    'HomeScreen displays animated dish card skeletons while initial menu loads and replaces them with real dishes',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      final menuCompleter = Completer<ResponseBody>();

      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
        ApiService.setDioForTesting(null);
      });

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
      dio.httpClientAdapter = _DelayedMenuAdapter(menuCompleter);
      ApiService.setDioForTesting(dio);

      await tester.pumpWidget(
        FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 13, 0)),
      );
      await tester.pump();

      // Log in while /api/products is still pending (use finite pumps because skeleton animates on Home)
      await tester.enterText(find.byType(TextFormField), '9876543210');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pump(const Duration(milliseconds: 200));
      await tester.pump(const Duration(milliseconds: 200));
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pump(const Duration(milliseconds: 300));
      await tester.pump(const Duration(milliseconds: 300));

      // Skeleton dish cards should be visible in Recommended Dishes while menu is loading
      expect(find.byType(DishGridCardSkeleton), findsNWidgets(6));
      expect(find.byType(RecommendedDishCard), findsNothing);
      expect(find.byType(BestSellerCard), findsNothing);

      // Scroll down to Best Sellers section (below the fold because scrollCacheExtent is 0)
      final verticalScrollable = find.descendant(
        of: find.byType(CustomScrollView),
        matching: find.byWidgetPredicate(
          (w) => w is Scrollable && w.axis == Axis.vertical,
        ),
      );
      await tester.scrollUntilVisible(
        find.text('Best Sellers'),
        300,
        scrollable: verticalScrollable,
      );
      await tester.pump();
      expect(find.byType(DishHorizontalCardSkeleton), findsWidgets);

      // Complete the menu API call with real dishes
      menuCompleter.complete(
        ResponseBody.fromString(
          '{"products":['
          '{"id":"d1","name":"Live Paneer Tikka","description":"Freshly grilled","price":240,"rating":4.8,"category_id":"starters","category":"Starters","food_type":"veg","imageUrl":"","prepTime":"15 mins","mealTimeIds":["lunch"],"isAvailable":true,"isPopular":false,"isBestSeller":true,"isRecommended":true}'
          '],"categories":[{"id":"starters","name":"Starters","subtitle":"Hot starters","imageUrl":""}],'
          '"mealTimes":[{"id":"lunch","name":"Lunch","start_time":"12:00","end_time":"16:00","is_enabled":true}],'
          '"activeMealTimes":[]}',
          200,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(DishGridCardSkeleton), findsNothing);
      expect(find.byType(DishHorizontalCardSkeleton), findsNothing);
      expect(find.byType(BestSellerCard), findsOneWidget);

      // Scroll back to top so RecommendedDishesGrid is also in viewport (scrollCacheExtent is 0)
      tester.state<ScrollableState>(verticalScrollable).position.jumpTo(0);
      await tester.pumpAndSettle();

      expect(find.text('Live Paneer Tikka'), findsWidgets);
      expect(find.byType(RecommendedDishCard), findsOneWidget);
    },
  );
}
