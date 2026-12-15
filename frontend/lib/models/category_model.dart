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
    this.isActive = true,
  });

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    final id = (json['id'] ?? '').toString();
    final name = (json['name'] ?? '').toString();
    final isActiveVal = json['isActive'] is bool
        ? json['isActive'] as bool
        : (json['is_active'] is bool ? json['is_active'] as bool : true);
    return CategoryModel(
      id: id,
      name: name,
      imageUrl: (json['imageUrl'] ?? json['image_url'] ?? '').toString(),
      icon: _iconForCategory(id, name),
      subtitle: (json['subtitle'] ?? '').toString(),
      isActive: isActiveVal,
    );
  }

  static IconData _iconForCategory(String id, String name) {
    final key = '${id.toLowerCase()} ${name.toLowerCase()}';
    if (key.contains('idly')) return Icons.breakfast_dining_rounded;
    if (key.contains('dosa')) return Icons.restaurant_rounded;
    if (key.contains('biryani') || key.contains('briyani')) {
      return Icons.rice_bowl_rounded;
    }
    if (key.contains('rice')) return Icons.ramen_dining_rounded;
    if (key.contains('snack')) return Icons.tapas_rounded;
    if (key.contains('chicken')) return Icons.set_meal_rounded;
    if (key.contains('mutton')) return Icons.kebab_dining_rounded;
    if (key.contains('fish')) return Icons.water_rounded;
    if (key.contains('dessert')) return Icons.icecream_rounded;
    if (key.contains('beverage') || key.contains('drink')) {
      return Icons.local_cafe_rounded;
    }
    return Icons.fastfood_rounded;
  }

  final String id;
  final String name;
  final String imageUrl;
  final IconData icon;
  final String subtitle;
  final bool isActive;
}
