import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/widgets/common/custom_app_button.dart';

void main() {
  test('ApiService.resolveMediaUrl normalizes uploaded image paths', () {
    expect(
      ApiService.resolveMediaUrl('/api/uploads/products/prod_123.jpg'),
      equals('${ApiService.baseUrl}/api/uploads/products/prod_123.jpg'),
    );
    expect(
      ApiService.resolveMediaUrl('https://cdn.example.com/biryani.jpg'),
      equals('https://cdn.example.com/biryani.jpg'),
    );
  });

  testWidgets(
    'FoodImageWidget uses BoxFit.cover, cacheWidth 480, and renders placeholder on empty/failed images',
    (WidgetTester tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Column(
              children: [
                SizedBox(
                  width: 120,
                  height: 120,
                  child: FoodImageWidget(
                    imageUrl: '/api/uploads/products/sample.jpg',
                    lazyLoad: false,
                  ),
                ),
                SizedBox(
                  width: 120,
                  height: 120,
                  child: FoodImageWidget(
                    imageUrl: '',
                    lazyLoad: false,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pump();

      final imageFinder = find.byType(Image);
      expect(imageFinder, findsOneWidget);

      final imageWidget = tester.widget<Image>(imageFinder);
      expect(imageWidget.fit, equals(BoxFit.cover));
      final provider = imageWidget.image as ResizeImage;
      expect(provider.width, equals(480));
      final networkProvider = provider.imageProvider as NetworkImage;
      expect(
        networkProvider.url,
        equals('${ApiService.baseUrl}/api/uploads/products/sample.jpg'),
      );

      // Both failed HTTP fetch (400 in widget tests) and empty URL render fallback food placeholder
      expect(find.byIcon(Icons.fastfood_rounded), findsNWidgets(2));
    },
  );
}
