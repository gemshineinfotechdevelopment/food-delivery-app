import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';

void main() {
  testWidgets('Editing profile name and saving does not throw framework assertion', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 19, 30)),
    );
    await tester.pumpAndSettle();

    // Login
    await tester.enterText(find.byType(TextFormField), '9876543210');
    await tester.pump();
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
    await tester.pump();
    await tester.tap(find.text('Verify OTP'));
    await tester.pumpAndSettle();

    // Open Profile sheet
    await tester.tap(find.byTooltip('Profile'));
    await tester.pumpAndSettle();

    // Open Edit Profile sheet
    await tester.tap(find.byTooltip('Edit Profile'));
    await tester.pumpAndSettle();

    // Change Full Name
    final nameField = find.widgetWithText(TextField, 'Full Name');
    await tester.enterText(nameField, 'Arjun Kumar');
    await tester.pump();

    // Tap Save Changes
    await tester.tap(find.text('Save Changes'));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);

    // Reopen Profile sheet and verify updated name persisted
    await tester.tap(find.byTooltip('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Arjun Kumar'), findsOneWidget);
  });
}
