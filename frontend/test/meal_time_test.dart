import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/models/meal_time_model.dart';

void main() {
  test('MealTimeSlot evaluates schedule, midnight crossing, and manual overrides', () {
    const breakfast = MealTimeSlot(
      id: 'breakfast',
      name: 'Breakfast',
      startMinutes: 7 * 60,
      endMinutes: 11 * 60,
    );

    expect(breakfast.isOpenAt(DateTime(2026, 12, 12, 7, 0)), isTrue);
    expect(breakfast.isOpenAt(DateTime(2026, 12, 12, 10, 59)), isTrue);
    expect(breakfast.isOpenAt(DateTime(2026, 12, 12, 11, 0)), isFalse);
    expect(
      breakfast.closedMessage(),
      equals('Breakfast is currently closed • Opens at 7:00 AM'),
    );

    // Midnight-crossing slot: 10:00 PM to 2:00 AM
    const lateNight = MealTimeSlot(
      id: 'late_night',
      name: 'Late Night',
      startMinutes: 22 * 60,
      endMinutes: 2 * 60,
    );
    expect(lateNight.isOpenAt(DateTime(2026, 12, 12, 23, 30)), isTrue);
    expect(lateNight.isOpenAt(DateTime(2026, 12, 13, 1, 15)), isTrue);
    expect(lateNight.isOpenAt(DateTime(2026, 12, 13, 2, 0)), isFalse);

    // Manual disable override closes meal even inside active window
    const forcedOff = MealTimeSlot(
      id: 'breakfast',
      name: 'Breakfast',
      startMinutes: 7 * 60,
      endMinutes: 11 * 60,
      isActive: false,
      manualOverride: 'disabled',
    );
    expect(forcedOff.isOpenAt(DateTime(2026, 12, 12, 8, 30)), isFalse);
    expect(
      forcedOff.closedMessage(),
      equals('Breakfast is currently closed (disabled by admin)'),
    );

    // Manual enable override opens meal even outside scheduled window
    const forcedOn = MealTimeSlot(
      id: 'breakfast',
      name: 'Breakfast',
      startMinutes: 7 * 60,
      endMinutes: 11 * 60,
      isActive: true,
      manualOverride: 'enabled',
    );
    expect(forcedOn.isOpenAt(DateTime(2026, 12, 12, 14, 0)), isTrue);
  });

  testWidgets('Unavailable meals show closed message and disable Add to Cart', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    // At 1:00 PM IST: Lunch is open, Breakfast (7 AM - 11 AM) is closed
    await tester.pumpWidget(
      FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 13, 0)),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField), '9876543210');
    await tester.pump();
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();

    // Home shows active Lunch serving summary and closed Breakfast notice
    expect(find.textContaining('Now Serving: Lunch'), findsOneWidget);
    expect(find.textContaining('Breakfast is currently closed'), findsOneWidget);

    // Breakfast-only item (Idly) is hidden on Home during Lunch
    expect(find.text('Idly'), findsNothing);

    // Search for Idly -> shown with closed status and disabled ordering
    await tester.tap(find.text('Search for dishes...'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Idly');
    await tester.pumpAndSettle();

    expect(find.text('Idly'), findsWidgets);
    expect(find.text('Closed'), findsOneWidget);
    expect(
      find.text('Breakfast is currently closed • Opens at 7:00 AM'),
      findsOneWidget,
    );

    // Open Idly details -> Add to Cart is disabled & shows closed message
    await tester.tap(find.text('Idly').last);
    await tester.pumpAndSettle();
    expect(find.text('Currently Unavailable'), findsOneWidget);
    expect(
      find.text('Breakfast is currently closed • Opens at 7:00 AM'),
      findsOneWidget,
    );
  });
}
