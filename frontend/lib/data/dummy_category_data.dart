import 'package:material_ui/material_ui.dart';

import '../models/category_model.dart';

class DummyCategoryData {
  const DummyCategoryData._();

  static const List<CategoryModel> categories = [
    CategoryModel(
      id: 'biryani',
      name: 'Biryani',
      subtitle: 'Hyderabadi & Lucknowi dum',
      imageUrl:
          'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80',
      icon: Icons.rice_bowl_rounded,
    ),
    CategoryModel(
      id: 'chicken_fried_rice',
      name: 'Chicken Fried Rice',
      subtitle: 'Wok-tossed & Schezwan rice',
      imageUrl:
          'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=400&q=80',
      icon: Icons.ramen_dining_rounded,
    ),
    CategoryModel(
      id: 'south_indian',
      name: 'South Indian',
      subtitle: 'Dosa, Idli Vada & Chettinad',
      imageUrl:
          'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80',
      icon: Icons.restaurant_rounded,
    ),
    CategoryModel(
      id: 'north_indian',
      name: 'North Indian',
      subtitle: 'Butter Chicken, Paneer & Naan',
      imageUrl:
          'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&q=80',
      icon: Icons.dinner_dining_rounded,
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
      id: 'beverages',
      name: 'Beverages',
      subtitle: 'Fresh lassi, cold brew & coolers',
      imageUrl:
          'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80',
      icon: Icons.local_cafe_rounded,
    ),
    CategoryModel(
      id: 'desserts',
      name: 'Desserts',
      subtitle: 'Molten cakes & sweet classics',
      imageUrl:
          'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=400&q=80',
      icon: Icons.icecream_rounded,
    ),
  ];
}
