import 'package:flutter_test/flutter_test.dart';

import 'package:food_delivery_app/data/dummy_food_data.dart';
import 'package:food_delivery_app/models/meal_time_model.dart';

void main() {
  test('Breakfast dishes are open during 8:00-11:30 and hidden afterwards', () {
    final idly = DummyFoodData.findById('f15')!; // Breakfast only
    final chickenBiryani = DummyFoodData.findById('f1')!; // Lunch & Dinner
    final samosa = DummyFoodData.findById('f8')!; // Evening Snacks

    // 9:30 AM -> Breakfast is open, Lunch/Snacks hidden
    final breakfastTime = DateTime(2026, 12, 12, 9, 30);
    expect(idly.isAvailableNow(breakfastTime), isTrue);
    expect(chickenBiryani.isAvailableNow(breakfastTime), isFalse);
    expect(samosa.isAvailableNow(breakfastTime), isFalse);

    // 11:30 AM -> Breakfast hidden, Lunch is open
    final lunchTime = DateTime(2026, 12, 12, 11, 30);
    expect(idly.isAvailableNow(lunchTime), isFalse);
    expect(chickenBiryani.isAvailableNow(lunchTime), isTrue);
    expect(samosa.isAvailableNow(lunchTime), isFalse);

    // 4:30 PM -> Evening Snacks open, Breakfast & Lunch hidden
    final snackTime = DateTime(2026, 12, 12, 16, 30);
    expect(idly.isAvailableNow(snackTime), isFalse);
    expect(chickenBiryani.isAvailableNow(snackTime), isFalse);
    expect(samosa.isAvailableNow(snackTime), isTrue);

    // 8:00 PM -> Dinner is open (Chicken Biryani + Dosa), Breakfast-only Idly hidden
    final dinnerTime = DateTime(2026, 12, 12, 20, 0);
    final dosa = DummyFoodData.findById('f3')!;
    expect(idly.isAvailableNow(dinnerTime), isFalse);
    expect(dosa.isAvailableNow(dinnerTime), isTrue);
    expect(chickenBiryani.isAvailableNow(dinnerTime), isTrue);

    // 11:45 PM -> All meal windows closed
    final lateNight = DateTime(2026, 12, 12, 23, 45);
    expect(MealTimeCatalog.activeSlotsAt(lateNight), isEmpty);
    expect(idly.isAvailableNow(lateNight), isFalse);
    expect(chickenBiryani.isAvailableNow(lateNight), isFalse);
  });
}
