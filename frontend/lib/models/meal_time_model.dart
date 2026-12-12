/// Time-based meal window (e.g., Breakfast 7:00 AM – 11:00 AM IST).
class MealTimeSlot {
  const MealTimeSlot({
    required this.id,
    required this.name,
    required this.startMinutes,
    required this.endMinutes,
    this.isActive = true,
    this.manualOverride = 'auto',
    this.serverIsOpenNow,
    this.nextOpenTime,
    this.nextCloseTime,
    this.statusMessage,
  });

  factory MealTimeSlot.fromJson(Map<String, dynamic> json) {
    final startStr =
        (json['startTime'] ?? json['start_time'] ?? '07:00').toString();
    final endStr =
        (json['endTime'] ?? json['end_time'] ?? '11:00').toString();
    final isActiveVal = json['isActive'] is bool
        ? json['isActive'] as bool
        : (json['is_enabled'] is bool
            ? json['is_enabled'] as bool
            : (json['is_active'] is bool ? json['is_active'] as bool : true));
    final overrideStr =
        (json['manualOverride'] ?? json['manual_override'] ?? 'auto')
            .toString()
            .toLowerCase();
    final serverOpen = json['isOpenNow'] is bool
        ? json['isOpenNow'] as bool
        : (json['is_available_now'] is bool
            ? json['is_available_now'] as bool
            : null);

    return MealTimeSlot(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? json['meal_name'] ?? '').toString(),
      startMinutes: _parseHhMm(startStr) ?? 7 * 60,
      endMinutes: _parseHhMm(endStr) ?? 11 * 60,
      isActive: isActiveVal,
      manualOverride:
          overrideStr == 'enabled' || overrideStr == 'disabled'
              ? overrideStr
              : 'auto',
      serverIsOpenNow: serverOpen,
      nextOpenTime: (json['nextOpenTime'] ?? json['next_open_time'])?.toString(),
      nextCloseTime:
          (json['nextCloseTime'] ?? json['next_close_time'])?.toString(),
      statusMessage:
          (json['statusMessage'] ?? json['status_message'])?.toString(),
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
  final String manualOverride;
  final bool? serverIsOpenNow;
  final String? nextOpenTime;
  final String? nextCloseTime;
  final String? statusMessage;

  static DateTime currentIstTime() {
    return DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30));
  }

  bool isOpenAt([DateTime? now]) {
    if (!isActive || manualOverride == 'disabled') return false;
    if (manualOverride == 'enabled') return true;
    if (now == null && serverIsOpenNow != null) {
      // Also double-check schedule locally so window transitions between polls take effect promptly
      final current = currentIstTime();
      final mins = current.hour * 60 + current.minute;
      if (startMinutes == endMinutes) return false;
      return startMinutes < endMinutes
          ? (mins >= startMinutes && mins < endMinutes)
          : (mins >= startMinutes || mins < endMinutes);
    }
    if (startMinutes == endMinutes) return false;
    final current = now ?? currentIstTime();
    final mins = current.hour * 60 + current.minute;
    if (startMinutes < endMinutes) {
      return mins >= startMinutes && mins < endMinutes;
    }
    return mins >= startMinutes || mins < endMinutes;
  }

  String get openTimeLabel => _formatMinutes12h(startMinutes);

  String get closeTimeLabel => _formatMinutes12h(endMinutes);

  String get formattedWindow => '$openTimeLabel – $closeTimeLabel';

  String closedMessage() {
    if (!isActive || manualOverride == 'disabled') {
      return '$name is currently closed (disabled by admin)';
    }
    return '$name is currently closed • Opens at $openTimeLabel';
  }

  static String _formatMinutes12h(int totalMinutes) {
    final hour24 = (totalMinutes ~/ 60) % 24;
    final minute = totalMinutes % 60;
    final period = hour24 >= 12 ? 'PM' : 'AM';
    final hour12 = hour24 % 12 == 0 ? 12 : hour24 % 12;
    return '$hour12:${minute.toString().padLeft(2, '0')} $period';
  }
}

/// Restaurant meal-time schedule and category-to-meal-time defaults (IST).
class MealTimeCatalog {
  const MealTimeCatalog._();

  static const List<MealTimeSlot> slots = [
    MealTimeSlot(
      id: 'breakfast',
      name: 'Breakfast',
      startMinutes: 7 * 60, // 07:00 AM
      endMinutes: 11 * 60, // 11:00 AM
    ),
    MealTimeSlot(
      id: 'lunch',
      name: 'Lunch',
      startMinutes: 12 * 60, // 12:00 PM
      endMinutes: 16 * 60, // 04:00 PM
    ),
    MealTimeSlot(
      id: 'evening_snacks',
      name: 'Evening Snacks',
      startMinutes: 16 * 60, // 04:00 PM
      endMinutes: 19 * 60, // 07:00 PM
    ),
    MealTimeSlot(
      id: 'dinner',
      name: 'Dinner',
      startMinutes: 19 * 60, // 07:00 PM
      endMinutes: 23 * 60, // 11:00 PM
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
    final target = now ?? MealTimeSlot.currentIstTime();
    return slots.where((slot) => slot.isOpenAt(target)).toList();
  }

  static bool isAnyMealTimeOpen(
    List<String> mealTimeIds, {
    String? categoryId,
    List<MealTimeSlot>? catalog,
    DateTime? now,
  }) {
    final effectiveIds = mealTimeIds.isNotEmpty
        ? mealTimeIds
        : mealTimeIdsForCategory(categoryId ?? '');
    final target = now ?? MealTimeSlot.currentIstTime();
    final activeCatalog = catalog ?? slots;
    for (final slot in activeCatalog) {
      if (effectiveIds.contains(slot.id) && slot.isOpenAt(target)) {
        return true;
      }
    }
    return false;
  }

  static String? unavailableReasonFor(
    List<String> mealTimeIds, {
    String? categoryId,
    List<MealTimeSlot>? catalog,
    DateTime? now,
  }) {
    final effectiveIds = mealTimeIds.isNotEmpty
        ? mealTimeIds
        : mealTimeIdsForCategory(categoryId ?? '');
    final target = now ?? MealTimeSlot.currentIstTime();
    final activeCatalog = catalog ?? slots;

    MealTimeSlot? firstMatched;
    for (final slot in activeCatalog) {
      if (!effectiveIds.contains(slot.id)) continue;
      firstMatched ??= slot;
      if (slot.isOpenAt(target)) return null;
    }

    return firstMatched?.closedMessage() ?? 'This meal is currently closed';
  }

  static String currentServingSummary([DateTime? now]) {
    final active = activeSlotsAt(now);
    if (active.isEmpty) {
      return 'Breakfast is currently closed • Opens at 7:00 AM';
    }
    return 'Now Serving: ${active.map((s) => '${s.name} (${s.formattedWindow})').join(' • ')}';
  }
}
