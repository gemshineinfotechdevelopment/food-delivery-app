/// Time-based meal window (e.g., Breakfast 8:00 AM - 11:30 AM).
class MealTimeSlot {
  const MealTimeSlot({
    required this.id,
    required this.name,
    required this.startMinutes,
    required this.endMinutes,
    this.isActive = true,
  });

  factory MealTimeSlot.fromJson(Map<String, dynamic> json) {
    return MealTimeSlot(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      startMinutes:
          _parseHhMm((json['startTime'] ?? json['start_time'] ?? '08:00').toString()) ??
          8 * 60,
      endMinutes:
          _parseHhMm((json['endTime'] ?? json['end_time'] ?? '23:30').toString()) ??
          23 * 60 + 30,
      isActive: json['isActive'] is bool
          ? json['isActive'] as bool
          : (json['is_active'] is bool ? json['is_active'] as bool : true),
    );
  }

  static int? _parseHhMm(String value) {
    final parts = value.trim().split(':');
    if (parts.length != 2) return null;
    final h = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    if (h == null || m == null || h < 0 || h > 23 || m < 0 || m > 59) {
      return null;
    }
    return h * 60 + m;
  }

  final String id;
  final String name;
  final int startMinutes;
  final int endMinutes;
  final bool isActive;

  bool isOpenAt([DateTime? now]) {
    if (!isActive || startMinutes == endMinutes) return false;
    final current = now ?? DateTime.now();
    final mins = current.hour * 60 + current.minute;
    if (startMinutes < endMinutes) {
      return mins >= startMinutes && mins < endMinutes;
    }
    return mins >= startMinutes || mins < endMinutes;
  }

  String get formattedWindow =>
      '${_formatMinutes12h(startMinutes)} – ${_formatMinutes12h(endMinutes)}';

  static String _formatMinutes12h(int totalMinutes) {
    final hour24 = (totalMinutes ~/ 60) % 24;
    final minute = totalMinutes % 60;
    final period = hour24 >= 12 ? 'PM' : 'AM';
    final hour12 = hour24 % 12 == 0 ? 12 : hour24 % 12;
    return '$hour12:${minute.toString().padLeft(2, '0')} $period';
  }
}

/// Restaurant meal-time schedule and category-to-meal-time defaults.
class MealTimeCatalog {
  const MealTimeCatalog._();

  static const List<MealTimeSlot> slots = [
    MealTimeSlot(
      id: 'breakfast',
      name: 'Breakfast',
      startMinutes: 8 * 60, // 08:00
      endMinutes: 11 * 60 + 30, // 11:30
    ),
    MealTimeSlot(
      id: 'lunch',
      name: 'Lunch',
      startMinutes: 11 * 60 + 30, // 11:30
      endMinutes: 15 * 60 + 30, // 15:30
    ),
    MealTimeSlot(
      id: 'evening_snacks',
      name: 'Evening Snacks',
      startMinutes: 15 * 60 + 30, // 15:30
      endMinutes: 19 * 60, // 19:00
    ),
    MealTimeSlot(
      id: 'dinner',
      name: 'Dinner',
      startMinutes: 19 * 60, // 19:00
      endMinutes: 23 * 60 + 30, // 23:30
    ),
  ];

  static const Map<String, List<String>> defaultCategoryMealTimes = {
    'south_indian': ['breakfast', 'dinner'],
    'biryani': ['lunch', 'dinner'],
    'rice': ['lunch', 'dinner'],
    'chicken_fried_rice': ['lunch', 'dinner'],
    'north_indian': ['lunch', 'dinner'],
    'chicken': ['lunch', 'dinner'],
    'mutton': ['lunch', 'dinner'],
    'fish': ['lunch', 'dinner'],
    'snacks': ['evening_snacks'],
    'desserts': ['evening_snacks', 'dinner'],
    'beverages': ['breakfast', 'lunch', 'evening_snacks', 'dinner'],
  };

  static List<String> mealTimeIdsForCategory(String categoryId) {
    return defaultCategoryMealTimes[categoryId.trim().toLowerCase()] ??
        const ['lunch', 'dinner'];
  }

  static List<MealTimeSlot> activeSlotsAt([DateTime? now]) {
    final target = now ?? DateTime.now();
    return slots.where((slot) => slot.isOpenAt(target)).toList();
  }

  static bool isAnyMealTimeOpen(
    List<String> mealTimeIds, {
    String? categoryId,
    DateTime? now,
  }) {
    final effectiveIds = mealTimeIds.isNotEmpty
        ? mealTimeIds
        : mealTimeIdsForCategory(categoryId ?? '');
    final target = now ?? DateTime.now();
    for (final slot in slots) {
      if (effectiveIds.contains(slot.id) && slot.isOpenAt(target)) {
        return true;
      }
    }
    return false;
  }

  static String currentServingSummary([DateTime? now]) {
    final active = activeSlotsAt(now);
    if (active.isEmpty) {
      return 'Kitchen Closed • Breakfast opens at 8:00 AM';
    }
    return 'Now Serving: ${active.map((s) => '${s.name} (${s.formattedWindow})').join(' • ')}';
  }
}
