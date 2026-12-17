import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/session_store.dart';

void main() {
  testWidgets(
    'Session, cookies, and cart cache persist across page reload and clear on logout',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final store = InMemorySessionStore();

      // 1. Initial load requires login
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 12, 19, 30),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Sign in to order your favourites'), findsOneWidget);

      // Log in with 10-digit mobile number + Demo OTP 123456
      await tester.enterText(find.byType(TextFormField), '9876543210');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      expect(find.text('Enter the 6-digit OTP sent to your mobile'), findsOneWidget);
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Food Categories'), findsOneWidget);

      // Verify session cookies & cache were saved
      expect(store.readCookie('sc_session'), equals('1'));
      expect(store.readCookie('sc_phone'), equals('+91 98765 43210'));
      expect(store.read('sc_app_cache_v1'), isNotNull);

      // Scroll to Recommended Dishes and add a dish to cart so cart cache is populated
      final verticalScrollable = find.byWidgetPredicate(
        (widget) => widget is Scrollable && widget.axis == Axis.vertical,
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

      // 2. Simulate full page reload with a new FoodDeliveryApp instance using same store
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 12, 19, 30),
        ),
      );
      await tester.pumpAndSettle();

      // User stays logged in on Home (does NOT redirect to login) and FloatingCartBar persists
      expect(find.text('Sign in to order your favourites'), findsNothing);
      expect(find.text('Food Categories'), findsOneWidget);
      expect(find.text('View Cart'), findsOneWidget);

      // Verify Cart screen actually retained the cached item after reload
      await tester.tap(find.text('View Cart'));
      await tester.pumpAndSettle();
      expect(find.text('Your Cart (1)'), findsOneWidget);
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();

      // Profile reflects persisted phone number
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      expect(find.text('+91 98765 43210'), findsOneWidget);

      // 3. Even if localStorage cache is cleared, valid session cookies keep user signed in
      store.remove('sc_app_cache_v1');
      await tester.pumpWidget(FoodDeliveryApp(key: UniqueKey(), sessionStore: store));
      await tester.pumpAndSettle();
      expect(find.text('Sign in to order your favourites'), findsNothing);
      expect(find.text('Food Categories'), findsOneWidget);

      // 4. Explicit logout clears cookies & cache, so reload returns to LoginScreen
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Logout'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Logout').last);
      await tester.pumpAndSettle();
      expect(find.text('Sign in to order your favourites'), findsOneWidget);
      expect(store.readCookie('sc_session'), isNull);
      expect(store.readCookie('sc_phone'), isNull);
      expect(store.read('sc_app_cache_v1'), isNull);

      await tester.pumpWidget(FoodDeliveryApp(key: UniqueKey(), sessionStore: store));
      await tester.pumpAndSettle();
      expect(find.text('Sign in to order your favourites'), findsOneWidget);
    },
  );
}
