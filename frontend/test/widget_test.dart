import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';

class _FakeApiService extends ApiService {
  @override
  Future<Map<String, dynamic>> checkHealth() async {
    return {'status': 'ok', 'env': 'test'};
  }
}

void main() {
  testWidgets('Renders environment info and checks backend health', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(FoodDeliveryApp(apiService: _FakeApiService()));

    expect(find.text('Food Delivery App'), findsOneWidget);
    expect(find.text('Check Backend Health'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.cloud_done_outlined));
    await tester.pumpAndSettle();

    expect(find.text('Connected (ok) • env: test'), findsOneWidget);
  });
}
