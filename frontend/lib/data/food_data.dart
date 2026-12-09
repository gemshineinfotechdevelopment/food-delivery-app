import 'package:material_ui/material_ui.dart';

/// Design tokens for the Single Restaurant Food Delivery Home Screen.
class AppColors {
  const AppColors._();

  static const Color primary = Color(0xFFE23744);
  static const Color primarySoft = Color(0xFFFDEBED);
  static const Color background = Color(0xFFFFFFFF);
  static const Color secondaryBackground = Color(0xFFFFFFFF);
  static const Color darkText = Color(0xFF222222);
  static const Color mutedText = Color(0xFF686B78);
  static const Color border = Color(0xFFECEEF2);
  static const Color vegGreen = Color(0xFF1BA672);
  static const Color nonVegRed = Color(0xFFE23744);
  static const Color starGold = Color(0xFFF5A623);
}

class RestaurantInfo {
  const RestaurantInfo._();

  static const String name = 'SpiceCraft Kitchen';
  static const String tagline = 'Cravings delivered fresh & fast';
  static const String rating = '4.8';
  static const List<String> savedLocations = [
    '12, MG Road, Bengaluru',
    'Indiranagar, 12th Main Rd',
    'Koramangala, 4th Block',
    'HSR Layout, Sector 2',
  ];
}

class FoodCategory {
  const FoodCategory({
    required this.id,
    required this.name,
    required this.imageUrl,
    required this.fallbackIcon,
  });

  final String id;
  final String name;
  final String imageUrl;
  final IconData fallbackIcon;
}

class FoodItem {
  const FoodItem({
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
}

class SpecialOffer {
  const SpecialOffer({
    required this.id,
    required this.code,
    required this.title,
    required this.subtitle,
    required this.badgeText,
    required this.gradientColors,
  });

  final String id;
  final String code;
  final String title;
  final String subtitle;
  final String badgeText;
  final List<Color> gradientColors;
}

class FoodData {
  const FoodData._();

  static const String promoBannerImageUrl =
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80';

  static const List<FoodCategory> categories = [
    FoodCategory(
      id: 'breakfast',
      name: 'Breakfast',
      imageUrl:
          'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=400&q=80',
      fallbackIcon: Icons.free_breakfast_rounded,
    ),
    FoodCategory(
      id: 'lunch',
      name: 'Lunch',
      imageUrl:
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80',
      fallbackIcon: Icons.lunch_dining_rounded,
    ),
    FoodCategory(
      id: 'dinner',
      name: 'Dinner',
      imageUrl:
          'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=400&q=80',
      fallbackIcon: Icons.dinner_dining_rounded,
    ),
    FoodCategory(
      id: 'snacks',
      name: 'Snacks',
      imageUrl:
          'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80',
      fallbackIcon: Icons.tapas_rounded,
    ),
    FoodCategory(
      id: 'beverages',
      name: 'Beverages',
      imageUrl:
          'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80',
      fallbackIcon: Icons.local_cafe_rounded,
    ),
    FoodCategory(
      id: 'desserts',
      name: 'Desserts',
      imageUrl:
          'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=400&q=80',
      fallbackIcon: Icons.icecream_rounded,
    ),
  ];

  static const List<FoodItem> items = [
    FoodItem(
      id: 'f1',
      name: 'Hyderabadi Dum Biryani',
      description:
          'Slow-cooked fragrant basmati rice layered with spiced tender chicken, saffron, and mint raita.',
      price: 329,
      originalPrice: 379,
      rating: 4.9,
      ratingCount: 1420,
      category: 'Dinner',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
      prepTime: '25 mins',
      isPopular: true,
      isBestSeller: true,
      badge: 'Bestseller',
    ),
    FoodItem(
      id: 'f2',
      name: 'Paneer Tikka Bowl',
      description:
          'Char-grilled cottage cheese cubes tossed in smoky makhani glaze over jeera rice and crisp salad.',
      price: 269,
      originalPrice: 310,
      rating: 4.8,
      ratingCount: 890,
      category: 'Lunch',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80',
      prepTime: '20 mins',
      isPopular: true,
      isRecommended: true,
      badge: 'Chef Special',
    ),
    FoodItem(
      id: 'f3',
      name: 'Crispy Masala Dosa',
      description:
          'Golden fermented crepe stuffed with spiced potato mash, served with coconut chutney and sambar.',
      price: 149,
      rating: 4.7,
      ratingCount: 1120,
      category: 'Breakfast',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80',
      prepTime: '15 mins',
      isPopular: true,
      isBestSeller: true,
      badge: 'Morning Hit',
    ),
    FoodItem(
      id: 'f4',
      name: 'Butter Chicken & Naan',
      description:
          'Velvety tomato-butter gravy with tandoori chicken morsels paired with two garlic butter naans.',
      price: 349,
      originalPrice: 399,
      rating: 4.9,
      ratingCount: 1680,
      category: 'Dinner',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80',
      prepTime: '25 mins',
      isBestSeller: true,
      isRecommended: true,
      badge: 'Must Try',
    ),
    FoodItem(
      id: 'f5',
      name: 'Avocado Poached Toast',
      description:
          'Artisanal sourdough topped with smashed Hass avocado, chili flakes, poached egg, and microgreens.',
      price: 219,
      rating: 4.6,
      ratingCount: 410,
      category: 'Breakfast',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
      prepTime: '12 mins',
      isRecommended: true,
    ),
    FoodItem(
      id: 'f6',
      name: 'Loaded Peri-Peri Fries',
      description:
          'Hand-cut crispy fries dusted with house peri-peri spice and drizzled with aged cheddar sauce.',
      price: 159,
      rating: 4.7,
      ratingCount: 740,
      category: 'Snacks',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
      prepTime: '10 mins',
      isBestSeller: true,
      isRecommended: true,
    ),
    FoodItem(
      id: 'f7',
      name: 'Punjabi Samosa Platter',
      description:
          'Flaky golden pastry triangles filled with spiced potatoes and peas, served with tamarind & mint dips.',
      price: 119,
      rating: 4.8,
      ratingCount: 950,
      category: 'Snacks',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80',
      prepTime: '12 mins',
      isPopular: true,
    ),
    FoodItem(
      id: 'f8',
      name: 'Signature Mango Lassi',
      description:
          'Thick Alphonso mango yogurt smoothie finished with crushed pistachios and a hint of cardamom.',
      price: 129,
      rating: 4.9,
      ratingCount: 620,
      category: 'Beverages',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&q=80',
      prepTime: '8 mins',
      isBestSeller: true,
      isRecommended: true,
    ),
    FoodItem(
      id: 'f9',
      name: 'Iced Caramel Cold Brew',
      description:
          '18-hour slow-steeped Arabica cold brew layered over ice with house salted caramel cream.',
      price: 169,
      rating: 4.7,
      ratingCount: 530,
      category: 'Beverages',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
      prepTime: '5 mins',
      isPopular: true,
    ),
    FoodItem(
      id: 'f10',
      name: 'Belgian Choco Lava Cake',
      description:
          'Warm dark chocolate sponge with a molten Belgian ganache center, served with vanilla bean drizzle.',
      price: 179,
      originalPrice: 209,
      rating: 4.9,
      ratingCount: 1090,
      category: 'Desserts',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=800&q=80',
      prepTime: '12 mins',
      isBestSeller: true,
      isRecommended: true,
      badge: 'Sweet Pick',
    ),
  ];

  static const List<SpecialOffer> specialOffers = [
    SpecialOffer(
      id: 'o1',
      code: 'FIRST20',
      title: '20% OFF First Order',
      subtitle: 'Save up to ₹120 on orders above ₹249',
      badgeText: 'WELCOME',
      gradientColors: [Color(0xFFE23744), Color(0xFFCB202D)],
    ),
    SpecialOffer(
      id: 'o2',
      code: 'FEAST150',
      title: 'Flat ₹150 OFF',
      subtitle: 'Valid on family combos & dinner bowls above ₹599',
      badgeText: 'MEGA DEAL',
      gradientColors: [Color(0xFF222222), Color(0xFF3E3E42)],
    ),
    SpecialOffer(
      id: 'o3',
      code: 'SWEET15',
      title: '15% OFF Desserts',
      subtitle: 'Pair any beverage or dessert with zero delivery fee',
      badgeText: 'COMBO',
      gradientColors: [Color(0xFF1BA672), Color(0xFF13865B)],
    ),
  ];

  static List<FoodItem> get popularDishes =>
      items.where((item) => item.isPopular).toList();

  static List<FoodItem> get bestSellers =>
      items.where((item) => item.isBestSeller).toList();

  static List<FoodItem> get recommendedDishes =>
      items.where((item) => item.isRecommended).toList();
}
