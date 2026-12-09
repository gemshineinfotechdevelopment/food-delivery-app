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
    required this.category,
    required this.isVeg,
    required this.imageUrl,
    required this.prepTime,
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

  final String id;
  final String name;
  final String description;
  final double price;
  final double? originalPrice;
  final double rating;
  final int ratingCount;
  final String category;
  final bool isVeg;
  final String imageUrl;
  final String prepTime;
  final bool isPopular;
  final bool isBestSeller;
  final bool isRecommended;
  final String? badge;
  final List<FoodCustomizationOption> portionOptions;
  final List<FoodCustomizationOption> addOnOptions;
}
