import 'package:material_ui/material_ui.dart';

import '../core/constants/app_colors.dart';
import '../models/food_model.dart';

class RestaurantProfile {
  const RestaurantProfile._();

  static const String name = 'SpiceCraft Kitchen';
  static const String tagline = 'Artisanal Flavors • Delivered Fresh';
  static const String rating = '4.8';
  static const String deliveryTime = '25-30 mins';
  static const String about =
      'SpiceCraft Kitchen is a single-kitchen culinary studio crafting '
      'freshly prepared Indian and contemporary comfort food using hand-ground '
      'spices, farm-fresh produce, and zero artificial preservatives.';
  static const String supportPhone = '+91 80 4123 9876';
  static const String supportEmail = 'care@spicecraftkitchen.in';
}

class CouponModel {
  const CouponModel({
    required this.code,
    required this.title,
    required this.description,
    required this.discountPercent,
    required this.maxDiscount,
    required this.minOrder,
    required this.badgeText,
    required this.gradientColors,
  });

  final String code;
  final String title;
  final String description;
  final double discountPercent;
  final double maxDiscount;
  final double minOrder;
  final String badgeText;
  final List<Color> gradientColors;
}

class DummyFoodData {
  const DummyFoodData._();

  static const String promoBannerImage =
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80';

  static const List<String> recentSearches = [
    'Hyderabadi Biryani',
    'Masala Dosa',
    'Paneer Bowl',
    'Mango Lassi',
  ];

  static const List<String> searchSuggestions = [
    'Biryani',
    'Butter Chicken',
    'Paneer',
    'Dosa',
    'Fries',
    'Lava Cake',
    'Cold Brew',
  ];

  static const List<CouponModel> coupons = [
    CouponModel(
      code: 'FIRST20',
      title: '20% OFF First Order',
      description: 'Get up to ₹120 off on orders above ₹249',
      discountPercent: 20,
      maxDiscount: 120,
      minOrder: 249,
      badgeText: 'WELCOME',
      gradientColors: [AppColors.primary, AppColors.primaryDark],
    ),
    CouponModel(
      code: 'FEAST150',
      title: 'Flat ₹150 OFF',
      description: 'Valid on orders above ₹599 from SpiceCraft',
      discountPercent: 100,
      maxDiscount: 150,
      minOrder: 599,
      badgeText: 'MEGA DEAL',
      gradientColors: [AppColors.textDark, Color(0xFF424247)],
    ),
    CouponModel(
      code: 'SWEET15',
      title: '15% OFF Combos',
      description: 'Save up to ₹90 on snacks, beverages & desserts',
      discountPercent: 15,
      maxDiscount: 90,
      minOrder: 199,
      badgeText: 'COMBO',
      gradientColors: [AppColors.success, Color(0xFF0E7C3A)],
    ),
  ];

  static const List<FoodModel> foods = [
    FoodModel(
      id: 'f1',
      name: 'Hyderabadi Dum Biryani',
      description:
          'Long-grain saffron basmati rice slow-cooked on dum with spiced chicken, caramelized onions, and cooling mint raita.',
      price: 329,
      originalPrice: 379,
      rating: 4.9,
      ratingCount: 1420,
      category: 'Biryani',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
      prepTime: '25 mins',
      isPopular: true,
      isBestSeller: true,
      badge: 'Bestseller',
    ),
    FoodModel(
      id: 'f2',
      name: 'Paneer Tikka Makhani Bowl',
      description:
          'Char-grilled cottage cheese cubes glazed in creamy tomato makhani gravy, served over fragrant jeera rice with kachumber.',
      price: 269,
      originalPrice: 310,
      rating: 4.8,
      ratingCount: 890,
      category: 'North Indian',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80',
      prepTime: '20 mins',
      isPopular: true,
      isRecommended: true,
      badge: 'Chef Special',
    ),
    FoodModel(
      id: 'f3',
      name: 'Crispy Ghee Masala Dosa',
      description:
          'Golden fermented rice-lentil crepe roasted with pure ghee, stuffed with spiced potato masala, coconut chutney, and sambar.',
      price: 149,
      rating: 4.7,
      ratingCount: 1120,
      category: 'South Indian',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80',
      prepTime: '15 mins',
      isPopular: true,
      isBestSeller: true,
      badge: 'Morning Hit',
    ),
    FoodModel(
      id: 'f4',
      name: 'Butter Chicken & Garlic Naan',
      description:
          'Smoky tandoori chicken simmered in velvety tomato-butter fenugreek gravy, paired with two blistered garlic naans.',
      price: 349,
      originalPrice: 399,
      rating: 4.9,
      ratingCount: 1680,
      category: 'North Indian',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80',
      prepTime: '25 mins',
      isBestSeller: true,
      isRecommended: true,
      badge: 'Must Try',
    ),
    FoodModel(
      id: 'f5',
      name: 'Avocado Poached Egg Toast',
      description:
          'Artisanal toasted sourdough layered with smashed Hass avocado, chili oil, soft poached egg, and toasted sesame.',
      price: 219,
      rating: 4.6,
      ratingCount: 410,
      category: 'Snacks',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
      prepTime: '12 mins',
      isRecommended: true,
    ),
    FoodModel(
      id: 'f6',
      name: 'Royal Veg Thali',
      description:
          'Complete homestyle platter with dal tadka, seasonal sabzi, paneer curry, two rotis, jeera rice, raita, and gulab jamun.',
      price: 289,
      originalPrice: 330,
      rating: 4.8,
      ratingCount: 770,
      category: 'North Indian',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
      prepTime: '22 mins',
      isPopular: true,
      isBestSeller: true,
      badge: 'Value Meal',
    ),
    FoodModel(
      id: 'f7',
      name: 'Loaded Peri-Peri Fries',
      description:
          'Crispy skin-on fries tossed in zesty house peri-peri seasoning and finished with warm aged cheddar drizzle.',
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
    FoodModel(
      id: 'f8',
      name: 'Punjabi Samosa Platter',
      description:
          'Crisp flaky pastry pockets stuffed with spiced potatoes and green peas, served with sweet tamarind and mint chutneys.',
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
    FoodModel(
      id: 'f9',
      name: 'Signature Mango Lassi',
      description:
          'Rich Alphonso mango blended with chilled creamy yogurt, roasted pistachios, and aromatic green cardamom.',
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
      portionOptions: [
        FoodCustomizationOption(id: '300ml', label: '300 ml', extraPrice: 0),
        FoodCustomizationOption(id: '500ml', label: '500 ml', extraPrice: 50),
      ],
      addOnOptions: [
        FoodCustomizationOption(
          id: 'extra_nuts',
          label: 'Extra Pistachio Crunch',
          extraPrice: 25,
        ),
      ],
    ),
    FoodModel(
      id: 'f10',
      name: 'Iced Caramel Cold Brew',
      description:
          '18-hour slow-steeped Chikmagalur Arabica cold brew over crystal ice with salted caramel cream foam.',
      price: 169,
      rating: 4.7,
      ratingCount: 530,
      category: 'Beverages',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
      prepTime: '5 mins',
      isPopular: true,
      portionOptions: [
        FoodCustomizationOption(id: 'regular', label: 'Regular', extraPrice: 0),
        FoodCustomizationOption(id: 'grande', label: 'Large', extraPrice: 45),
      ],
      addOnOptions: [
        FoodCustomizationOption(
          id: 'espresso_shot',
          label: 'Extra Espresso Shot',
          extraPrice: 40,
        ),
      ],
    ),
    FoodModel(
      id: 'f11',
      name: 'Belgian Choco Lava Cake',
      description:
          'Warm dark cocoa sponge revealing a molten Belgian chocolate ganache core, served with vanilla bean drizzle.',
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
      portionOptions: [
        FoodCustomizationOption(id: 'single', label: 'Single', extraPrice: 0),
        FoodCustomizationOption(id: 'duo', label: 'Pack of 2', extraPrice: 150),
      ],
      addOnOptions: [
        FoodCustomizationOption(
          id: 'vanilla_scoop',
          label: 'Vanilla Ice Cream Scoop',
          extraPrice: 45,
        ),
      ],
    ),
    FoodModel(
      id: 'f12',
      name: 'Saffron Gulab Jamun (2 pcs)',
      description:
          'Melt-in-mouth khoya dumplings soaked in warm rose-cardamom saffron syrup and garnished with almond slivers.',
      price: 99,
      rating: 4.8,
      ratingCount: 840,
      category: 'Desserts',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80',
      prepTime: '8 mins',
      isPopular: true,
      portionOptions: [
        FoodCustomizationOption(id: '2pcs', label: '2 Pieces', extraPrice: 0),
        FoodCustomizationOption(id: '4pcs', label: '4 Pieces', extraPrice: 80),
      ],
      addOnOptions: [
        FoodCustomizationOption(
          id: 'rabri',
          label: 'Warm Rabri Topping',
          extraPrice: 40,
        ),
      ],
    ),
    FoodModel(
      id: 'f13',
      name: 'Classic Chicken Fried Rice',
      description:
          'Fragrant basmati rice wok-tossed on high flame with tender chicken strips, spring onions, egg, and soy-pepper glaze.',
      price: 229,
      originalPrice: 259,
      rating: 4.8,
      ratingCount: 980,
      category: 'Chicken Fried Rice',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
      prepTime: '15 mins',
      isPopular: true,
      badge: 'Wok Hit',
    ),
    FoodModel(
      id: 'f14',
      name: 'Schezwan Chicken Fried Rice',
      description:
          'Fiery Sichuan-style chicken fried rice with roasted garlic, crunchy bell peppers, and smoky chili oil.',
      price: 249,
      rating: 4.7,
      ratingCount: 640,
      category: 'Chicken Fried Rice',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
      prepTime: '18 mins',
      isBestSeller: true,
    ),
    FoodModel(
      id: 'f15',
      name: 'Idli Sambar & Medu Vada',
      description:
          'Steamed fluffy rice cakes paired with crispy golden medu vada, hot drumstick sambar, and three signature chutneys.',
      price: 119,
      rating: 4.8,
      ratingCount: 910,
      category: 'South Indian',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80',
      prepTime: '12 mins',
    ),
    FoodModel(
      id: 'f16',
      name: 'Chettinad Chicken & Parotta',
      description:
          'Aromatic stone-ground black pepper Chettinad chicken curry served with two flaky layered Malabar parottas.',
      price: 299,
      originalPrice: 339,
      rating: 4.9,
      ratingCount: 720,
      category: 'South Indian',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80',
      prepTime: '22 mins',
    ),
    FoodModel(
      id: 'f17',
      name: 'Dal Makhani & Tandoori Roti',
      description:
          '24-hour slow-simmered black lentils finished with white butter and cream, served with two crisp tandoori rotis.',
      price: 239,
      rating: 4.8,
      ratingCount: 830,
      category: 'North Indian',
      isVeg: true,
      imageUrl:
          'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80',
      prepTime: '20 mins',
    ),
    FoodModel(
      id: 'f18',
      name: 'Lucknowi Mutton Dum Biryani',
      description:
          'Awadhi-style fragrant biryani with melt-in-mouth spiced mutton, kewra essence, and caramelized birista.',
      price: 389,
      originalPrice: 439,
      rating: 4.9,
      ratingCount: 690,
      category: 'Biryani',
      isVeg: false,
      imageUrl:
          'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80',
      prepTime: '28 mins',
    ),
  ];

  static final List<FoodModel> popularFoods = List.unmodifiable(
    foods.where((f) => f.isPopular),
  );

  static final List<FoodModel> bestSellerFoods = List.unmodifiable(
    foods.where((f) => f.isBestSeller),
  );

  static final List<FoodModel> recommendedFoods = List.unmodifiable(
    foods.where((f) => f.isRecommended),
  );

  static final Map<String, FoodModel> _foodById = {
    for (final food in foods) food.id: food,
  };

  static FoodModel? findById(String id) => _foodById[id];

  static List<FoodModel> filterByCategory({
    required String category,
    bool vegOnly = false,
  }) {
    return foods.where((food) {
      if (category != 'All' && food.category != category) return false;
      if (vegOnly && !food.isVeg) return false;
      return true;
    }).toList();
  }

  static List<FoodModel> searchFoods(String query) {
    final normalized = query.trim().toLowerCase();
    if (normalized.isEmpty) return const [];
    return foods
        .where(
          (food) =>
              food.name.toLowerCase().contains(normalized) ||
              food.description.toLowerCase().contains(normalized) ||
              food.category.toLowerCase().contains(normalized),
        )
        .toList();
  }
}
