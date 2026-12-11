import 'package:material_ui/material_ui.dart';

/// Product-level dietary classification (Veg or Non-Veg).
enum FoodType {
  veg,
  nonVeg;

  String get apiValue => this == FoodType.veg ? 'veg' : 'non-veg';

  String get label => this == FoodType.veg ? 'Veg' : 'Non-Veg';

  bool get isVeg => this == FoodType.veg;

  static FoodType? fromQuery(String? value) {
    final normalized = value?.trim().toLowerCase();
    if (normalized == 'veg') return FoodType.veg;
    if (normalized == 'non-veg' || normalized == 'non_veg') {
      return FoodType.nonVeg;
    }
    return null;
  }

  static FoodType fromApi(String? value, {bool fallbackIsVeg = true}) {
    return fromQuery(value) ?? (fallbackIsVeg ? FoodType.veg : FoodType.nonVeg);
  }
}

/// Model representing a kitchen menu category (independent of Veg/Non-Veg type).
class CategoryModel {
  const CategoryModel({
    required this.id,
    required this.name,
    required this.imageUrl,
    required this.icon,
    required this.subtitle,
  });

  final String id;
  final String name;
  final String imageUrl;
  final IconData icon;
  final String subtitle;
}
