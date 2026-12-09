import 'package:material_ui/material_ui.dart';

/// Model representing a food category (Breakfast, Lunch, Dinner, etc.).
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
