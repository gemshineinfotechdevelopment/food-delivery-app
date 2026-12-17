import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/services/session_store.dart';

void main() {
  tearDown(() {
    ApiService.setDioForTesting(null);
  });

  testWidgets(
    'Checkout requires customer name and allows only alphabetic characters',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final store = InMemorySessionStore();

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          enforceMealTime: false,
        ),
      );
      await tester.pumpAndSettle();

      // Use standard Demo OTP flow in UI
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(find.text('Food Categories'), findsOneWidget);

      // Navigate via Add -> Cart -> Checkout
      await tester.ensureVisible(find.text('Veg Biryani').first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Veg Biryani').first);
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Add to Cart'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('View Cart'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Proceed to Checkout'));
      await tester.pumpAndSettle();

      expect(find.text('Checkout'), findsOneWidget);
      final nameField = find.byKey(
        const Key('checkout_customer_name_field'),
      );
      expect(nameField, findsOneWidget);

      // Clear customer name -> required validation triggers on submit
      await tester.enterText(nameField, '   ');
      await tester.pump();
      await tester.tap(find.textContaining('Place Order'));
      await tester.pumpAndSettle();
      expect(find.text('Customer name is required'), findsOneWidget);

      // Entering digits & symbols strips non-alpha characters via inputFormatter
      await tester.enterText(nameField, '12345!@#');
      await tester.pump();
      final formFieldWidget = tester.widget<TextFormField>(nameField);
      expect(formFieldWidget.controller?.text, isEmpty);

      await tester.enterText(nameField, 'Priya123 Nair@');
      await tester.pump();
      expect(formFieldWidget.controller?.text, equals('Priya Nair'));
    },
  );
}
