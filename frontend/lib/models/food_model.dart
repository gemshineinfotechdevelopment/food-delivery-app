import 'category_model.dart';
import 'meal_time_model.dart';

/// Customization option for a dish (e.g., Spice Level, Extra Cheese).
class FoodCustomizationOption {
  const FoodCustomizationOption({
    required this.id,
    required this.label,
    this.extraPrice = 0,
  });

  final String id;
  final String label;
  final double extraPrice;
}

/// Model representing a single menu item from the restaurant.
class FoodModel {
  const FoodModel({
    required this.id,
    required this.name,
    required this.description,
    required this.price,
    this.originalPrice,
    required this.rating,
    required this.ratingCount,
    required this.categoryId,
    required this.category,
    required this.foodType,
    required this.imageUrl,
    required this.prepTime,
    this.mealTimeIds = const [],
    this.isAvailable = true,
    this.isActive = true,
    this.isPopular = false,
    this.isBestSeller = false,
    this.isRecommended = false,
    this.badge,
    this.portionOptions = const [
      FoodCustomizationOption(id: 'regular', label: 'Regular', extraPrice: 0),
      FoodCustomizationOption(id: 'large', label: 'Large Bowl', extraPrice: 60),
    ],
    this.addOnOptions = const [
      FoodCustomizationOption(
        id: 'extra_dip',
        label: 'Extra Mint Chutney',
        extraPrice: 20,
      ),
      FoodCustomizationOption(
        id: 'extra_cheese',
        label: 'Extra Cheese / Butter',
        extraPrice: 35,
      ),
    ],
  });

  factory FoodModel.fromJson(Map<String, dynamic> json) {
    final fallbackIsVeg = json['isVeg'] is bool ? json['isVeg'] as bool : true;
    final rawMealTimeIds = json['mealTimeIds'] is List
        ? (json['mealTimeIds'] as List).map((e) => e.toString()).toList()
        : const <String>[];
    return FoodModel(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      price: (json['price'] as num?)?.toDouble() ?? 0,
      originalPrice: (json['originalPrice'] as num?)?.toDouble(),
      rating: (json['rating'] as num?)?.toDouble() ?? 4.8,
      ratingCount: (json['ratingCount'] as num?)?.toInt() ?? 100,
      categoryId: (json['category_id'] ?? json['categoryId'] ?? '').toString(),
      category: (json['category'] ?? '').toString(),
      foodType: FoodType.fromApi(
        json['food_type']?.toString(),
        fallbackIsVeg: fallbackIsVeg,
      ),
      imageUrl: (json['imageUrl'] ?? '').toString(),
      prepTime: (json['prepTime'] ?? '20 mins').toString(),
      mealTimeIds: rawMealTimeIds,
      isAvailable: json['isAvailable'] is bool
          ? json['isAvailable'] as bool
          : (json['isActive'] is bool ? json['isActive'] as bool : true),
      isActive: json['isActive'] is bool
          ? json['isActive'] as bool
          : (json['is_active'] is bool
              ? json['is_active'] as bool
              : (json['isAvailable'] is bool
                  ? json['isAvailable'] as bool
                  : true)),
      isPopular: json['isPopular'] == true,
      isBestSeller: json['isBestSeller'] == true,
      isRecommended: json['isRecommended'] == true,
      badge: json['badge']?.toString(),
    );
  }

  final String id;
  final String name;
  final String description;
  final double price;
  final double? originalPrice;
  final double rating;
  final int ratingCount;
  final String categoryId;
  final String category;
  final FoodType foodType;
  final String imageUrl;
  final String prepTime;
  final List<String> mealTimeIds;
  final bool isAvailable;
  final bool isActive;
  final bool isPopular;
  final bool isBestSeller;
  final bool isRecommended;
  final String? badge;
  final List<FoodCustomizationOption> portionOptions;
  final List<FoodCustomizationOption> addOnOptions;

  bool get isVeg => foodType == FoodType.veg;

  bool isAvailableNow([DateTime? now]) => MealTimeCatalog.isAnyMealTimeOpen(
    mealTimeIds,
    categoryId: categoryId,
    now: now,
  );
}
