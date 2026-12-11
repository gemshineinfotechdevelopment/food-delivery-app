import 'package:material_ui/material_ui.dart';

import '../models/category_model.dart';

/// Independent food categories (Veg and Non-Veg are managed per product).
class DummyCategoryData {
  const DummyCategoryData._();

  static const List<CategoryModel> categories = [
    CategoryModel(
      id: 'south_indian',
      name: 'South Indian',
      subtitle: 'Idly, Dosa & chutneys',
      imageUrl:
          'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80',
      icon: Icons.restaurant_rounded,
    ),
    CategoryModel(
      id: 'north_indian',
      name: 'North Indian',
      subtitle: 'Paneer, Dal Makhani & Thali',
      imageUrl:
          'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80',
      icon: Icons.dinner_dining_rounded,
    ),
    CategoryModel(
      id: 'biryani',
      name: 'Biryani',
      subtitle: 'Veg, Chicken & Mutton dum biryani',
      imageUrl:
          'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80',
      icon: Icons.rice_bowl_rounded,
    ),
    CategoryModel(
      id: 'rice',
      name: 'Rice',
      subtitle: 'Egg Fried Rice & pulao bowls',
      imageUrl:
          'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=400&q=80',
      icon: Icons.ramen_dining_rounded,
    ),
    CategoryModel(
      id: 'snacks',
      name: 'Snacks',
      subtitle: 'Samosas, fries & quick bites',
      imageUrl:
          'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80',
      icon: Icons.tapas_rounded,
    ),
    CategoryModel(
      id: 'chicken',
      name: 'Chicken',
      subtitle: 'Butter Chicken & pepper roasts',
      imageUrl:
          'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&q=80',
      icon: Icons.set_meal_rounded,
    ),
    CategoryModel(
      id: 'mutton',
      name: 'Mutton',
      subtitle: 'Slow-cooked mutton curries',
      imageUrl:
          'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=400&q=80',
      icon: Icons.kebab_dining_rounded,
    ),
    CategoryModel(
      id: 'fish',
      name: 'Fish',
      subtitle: 'Coastal fish curry & fry',
      imageUrl:
          'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80',
      icon: Icons.water_rounded,
    ),
    CategoryModel(
      id: 'desserts',
      name: 'Desserts',
      subtitle: 'Molten cakes & sweet classics',
      imageUrl:
          'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=400&q=80',
      icon: Icons.icecream_rounded,
    ),
    CategoryModel(
      id: 'beverages',
      name: 'Beverages',
      subtitle: 'Fresh lassi & cold brew',
      imageUrl:
          'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80',
      icon: Icons.local_cafe_rounded,
    ),
  ];

  static CategoryModel? findByNameOrId(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final normalized = value.trim().toLowerCase();
    for (final cat in categories) {
      if (cat.id.toLowerCase() == normalized ||
          cat.name.toLowerCase() == normalized) {
        return cat;
      }
    }
    return null;
  }
}
