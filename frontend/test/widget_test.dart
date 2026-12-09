import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';

void main() {
  testWidgets('Full single-restaurant ordering flow across screens', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(const FoodDeliveryApp());
    await tester.pumpAndSettle();

    // Home screen checks
    expect(find.text('SpiceCraft Kitchen'), findsOneWidget);
    expect(find.text('Food Categories'), findsOneWidget);
    expect(find.text('Popular Dishes'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Categories'), findsOneWidget);
    expect(find.text('Search'), findsOneWidget);
    expect(find.text('Cart'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);

    // Verify search bar stays completely still while scrolling down Home Screen
    final searchPosBefore = tester.getTopLeft(find.text('Search for dishes...'));
    final verticalScrollable = find.byWidgetPredicate(
      (widget) => widget is Scrollable && widget.axis == Axis.vertical,
    );
    await tester.scrollUntilVisible(
      find.text('Special Offers'),
      250,
      scrollable: verticalScrollable,
    );
    expect(find.text('Special Offers'), findsOneWidget);
    expect(find.text('Search for dishes...'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Search for dishes...')),
      equals(searchPosBefore),
    );

    // Tap a dish card to open Food Details Screen
    await tester.scrollUntilVisible(
      find.text('Hyderabadi Dum Biryani'),
      -250,
      scrollable: verticalScrollable,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Hyderabadi Dum Biryani').first);
    await tester.pumpAndSettle();

    expect(find.text('Choose Portion Size'), findsOneWidget);
    expect(find.text('Add to Cart • ₹329'), findsOneWidget);

    // Add to Cart from Food Details
    await tester.tap(find.text('Add to Cart • ₹329'));
    await tester.pumpAndSettle();

    // Navigate to Cart via SnackBar action
    await tester.tap(find.text('View Cart'));
    await tester.pumpAndSettle();

    expect(find.text('Your Cart (1)'), findsOneWidget);
    expect(find.text('Bill Details'), findsOneWidget);

    // Proceed to Checkout
    await tester.tap(find.text('Proceed to Checkout'));
    await tester.pumpAndSettle();

    expect(find.text('Checkout'), findsOneWidget);
    expect(find.text('Cash on Delivery'), findsOneWidget);

    // Place Order -> navigates to Order Tracking
    await tester.tap(find.textContaining('Place Order'));
    await tester.pumpAndSettle();

    expect(find.text('Order Progress'), findsOneWidget);
    expect(find.text('Order Placed'), findsOneWidget);
    expect(find.text('Out for Delivery'), findsOneWidget);

    // Back to Home
    await tester.tap(find.text('Back to Home'));
    await tester.pumpAndSettle();
    expect(find.text('SpiceCraft Kitchen'), findsOneWidget);
  });

  testWidgets('Categories, Search, and Profile -> My Orders navigation', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(const FoodDeliveryApp());
    await tester.pumpAndSettle();

    // Categories tab
    await tester.tap(find.text('Categories'));
    await tester.pumpAndSettle();
    expect(find.text('Menu Categories'), findsOneWidget);

    // Search tab + empty state
    await tester.tap(find.text('Search'));
    await tester.pumpAndSettle();
    expect(find.text('Search Menu'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'NonExistentDishXYZ');
    await tester.pumpAndSettle();
    expect(
      find.text('No dishes found for "NonExistentDishXYZ"'),
      findsOneWidget,
    );

    // Profile tab -> My Orders
    await tester.tap(find.text('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Aarav Sharma'), findsOneWidget);
    await tester.tap(find.text('My Orders'));
    await tester.pumpAndSettle();
    expect(find.text('Order #SC-10428'), findsOneWidget);
  });
}
