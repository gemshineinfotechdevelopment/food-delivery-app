import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/data/dummy_food_data.dart';
import 'package:food_delivery_app/main.dart';

Finder _findNetworkImage(String url) {
  return find.byWidgetPredicate((widget) {
    if (widget is! Image) return false;
    final provider = widget.image is ResizeImage
        ? (widget.image as ResizeImage).imageProvider
        : widget.image;
    return provider is NetworkImage && provider.url == url;
  });
}

void main() {
  testWidgets(
    'Bottom dish images do not load while at top, and load when scrolled into view',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      await tester.pumpWidget(const FoodDeliveryApp(enforceMealTime: false));
      await tester.pumpAndSettle();

      // Log in with 10-digit mobile number to reach HomeScreen.
      await tester.enterText(find.byType(TextFormField), '9876543210');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();

      // Top-of-page visible image loads immediately.
      expect(_findNetworkImage(DummyFoodData.promoBannerImage), findsOneWidget);

      // Best-seller-only & recommended-only images below the fold have not loaded yet.
      final muttonBiryani = DummyFoodData.findById('f18')!;
      final butterChicken = DummyFoodData.findById('f4')!;
      final avocadoToast = DummyFoodData.findById('f5')!;
      final lavaCake = DummyFoodData.findById('f11')!;
      expect(_findNetworkImage(muttonBiryani.imageUrl), findsNothing);
      expect(_findNetworkImage(butterChicken.imageUrl), findsNothing);
      expect(_findNetworkImage(avocadoToast.imageUrl), findsNothing);
      expect(_findNetworkImage(lavaCake.imageUrl), findsNothing);

      // Scroll down to Best Sellers and confirm its visible image loads once in view.
      final verticalScrollable = find.byWidgetPredicate(
        (widget) => widget is Scrollable && widget.axis == Axis.vertical,
      );
      await tester.scrollUntilVisible(
        find.text(muttonBiryani.name),
        200,
        scrollable: verticalScrollable,
      );
      await tester.pumpAndSettle();

      expect(_findNetworkImage(muttonBiryani.imageUrl), findsWidgets);

      // Scroll Best Sellers horizontally to bring Butter Chicken into view.
      final bestSellersHorizontal = find
          .descendant(
            of: find.ancestor(
              of: find.text('Best Sellers'),
              matching: find.byType(Column),
            ),
            matching: find.byWidgetPredicate(
              (widget) => widget is Scrollable && widget.axis == Axis.horizontal,
            ),
          )
          .first;
      await tester.scrollUntilVisible(
        find.text(butterChicken.name),
        200,
        scrollable: bestSellersHorizontal,
      );
      await tester.pumpAndSettle();

      expect(_findNetworkImage(butterChicken.imageUrl), findsWidgets);

      // Scroll down to Recommended For You at the bottom of the page.
      await tester.scrollUntilVisible(
        find.text(lavaCake.name),
        250,
        scrollable: verticalScrollable,
      );
      await tester.pumpAndSettle();

      expect(_findNetworkImage(avocadoToast.imageUrl), findsWidgets);
      expect(_findNetworkImage(lavaCake.imageUrl), findsWidgets);
    },
  );
}
