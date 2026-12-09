import 'package:material_ui/material_ui.dart';

import '../models/category_model.dart';

class DummyCategoryData {
  const DummyCategoryData._();

  static const List<CategoryModel> categories = [
    CategoryModel(
      id: 'breakfast',
      name: 'Breakfast',
      subtitle: 'Crispy dosas & morning bowls',
      imageUrl:
          'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=400&q=80',
      icon: Icons.free_breakfast_rounded,
    ),
    CategoryModel(
      id: 'lunch',
      name: 'Lunch',
      subtitle: 'Hearty thalis & rice bowls',
      imageUrl:
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80',
      icon: Icons.lunch_dining_rounded,
    ),
    CategoryModel(
      id: 'dinner',
      name: 'Dinner',
      subtitle: 'Signature curries & biryanis',
      imageUrl:
          'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=400&q=80',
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
