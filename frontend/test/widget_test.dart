import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:food_delivery_app/main.dart';

void main() {
  testWidgets('Home screen renders all required sections and interactions', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(const FoodDeliveryApp());
    await tester.pump();

    // Header, Search Bar, Promo Banner, Quick Offers, Categories
    expect(find.text('SpiceCraft Kitchen'), findsOneWidget);
    expect(find.text('Cravings delivered fresh & fast'), findsOneWidget);
    expect(find.text('12, MG Road, Bengaluru'), findsOneWidget);
    expect(find.text('Search for dishes...'), findsOneWidget);
    expect(find.text('Delicious Food,\nDelivered Fresh!'), findsOneWidget);
    expect(find.text('Get 20% OFF on your first order'), findsOneWidget);
    expect(find.text('Order Now'), findsOneWidget);
    expect(find.text('20% Off'), findsOneWidget);
    expect(find.text('Free Delivery'), findsOneWidget);
    expect(find.text('Above ₹299'), findsOneWidget);
    expect(find.text('Food Categories'), findsOneWidget);
    expect(find.text('See all'), findsOneWidget);
    expect(find.text('Breakfast'), findsWidgets);
    expect(find.text('Lunch'), findsWidgets);
    expect(find.text('Popular Dishes'), findsOneWidget);

    // Bottom Navigation Bar items
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Categories'), findsOneWidget);
    expect(find.text('Search'), findsOneWidget);
    expect(find.text('Cart'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);

    // Scroll Popular Dishes into view, tap ADD, and verify cart badge increments
    await tester.ensureVisible(find.text('ADD').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('ADD').first);
    await tester.pump();
    expect(find.text('1'), findsWidgets);

    final verticalScrollable = find.byWidgetPredicate(
      (widget) => widget is Scrollable && widget.axis == Axis.vertical,
    );

    // Scroll down to verify Best Sellers, Recommended For You, Special Offers
    await tester.scrollUntilVisible(
      find.text('Best Sellers'),
      250,
      scrollable: verticalScrollable,
    );
    expect(find.text('Best Sellers'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Recommended For You'),
      250,
      scrollable: verticalScrollable,
    );
    expect(find.text('Recommended For You'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Special Offers'),
      250,
      scrollable: verticalScrollable,
    );
    expect(find.text('Special Offers'), findsOneWidget);
    expect(find.text('20% OFF First Order'), findsOneWidget);
  });

  testWidgets('Search filters dishes on the Home Screen', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(const FoodDeliveryApp());
    await tester.pump();

    await tester.enterText(find.byType(TextField), 'Biryani');
    await tester.pump();

    expect(find.text('Hyderabadi Dum Biryani'), findsWidgets);
    expect(find.text('Showing 1 matching dish(es)'), findsOneWidget);
  });
}
