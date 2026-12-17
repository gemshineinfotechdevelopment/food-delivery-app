import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/data/dummy_food_data.dart';
import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/widgets/home/recommended_dishes_grid.dart';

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

      // Log in with 10-digit mobile number + demo OTP to reach HomeScreen.
      await tester.enterText(find.byType(TextFormField), '9876543210');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      // Top-of-page visible image loads immediately.
      expect(_findNetworkImage(DummyFoodData.promoBannerImage), findsOneWidget);

      // Recommended & dinner-only images below the fold have not loaded yet.
      final muttonBiryani = DummyFoodData.findById('f18')!;
      final butterChicken = DummyFoodData.findById('f4')!;
      final avocadoToast = DummyFoodData.findById('f5')!;
      final lavaCake = DummyFoodData.findById('f11')!;
      expect(_findNetworkImage(muttonBiryani.imageUrl), findsNothing);
      expect(_findNetworkImage(butterChicken.imageUrl), findsNothing);
      expect(_findNetworkImage(avocadoToast.imageUrl), findsNothing);
      expect(_findNetworkImage(lavaCake.imageUrl), findsNothing);

      // Scroll down to Recommended Dishes row 2 (Butter Chicken & Egg Pepper Masala Roast).
      await tester.ensureVisible(
        find.ancestor(
          of: find.text(butterChicken.name).first,
          matching: find.byType(RecommendedDishCard),
        ),
      );
      await tester.pumpAndSettle();

      expect(_findNetworkImage(butterChicken.imageUrl), findsWidgets);
      expect(_findNetworkImage(avocadoToast.imageUrl), findsWidgets);

      // Scroll down to lower Recommended row (Belgian Choco Lava Cake).
      await tester.ensureVisible(
        find.ancestor(
          of: find.text(lavaCake.name).first,
          matching: find.byType(RecommendedDishCard),
        ),
      );
      await tester.pumpAndSettle();

      expect(_findNetworkImage(lavaCake.imageUrl), findsWidgets);
    },
  );
}
