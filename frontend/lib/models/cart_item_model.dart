import 'food_model.dart';

/// Model representing an item currently added to the shopping cart.
class CartItemModel {
  const CartItemModel({
    required this.key,
    required this.food,
    required this.quantity,
    this.selectedPortion = 'Regular',
    this.portionExtraPrice = 0,
    this.selectedAddOns = const [],
    this.addOnsExtraPrice = 0,
  });

  final String key;
  final FoodModel food;
  final int quantity;
  final String selectedPortion;
  final double portionExtraPrice;
  final List<String> selectedAddOns;
  final double addOnsExtraPrice;

  double get unitPrice => food.price + portionExtraPrice + addOnsExtraPrice;

  double get lineTotal => unitPrice * quantity;

  String get customizationSummary {
    final parts = <String>[selectedPortion, ...selectedAddOns];
    return parts.join(' • ');
  }

  CartItemModel copyWith({
    int? quantity,
  }) {
    return CartItemModel(
      key: key,
      food: food,
      quantity: quantity ?? this.quantity,
      selectedPortion: selectedPortion,
      portionExtraPrice: portionExtraPrice,
      selectedAddOns: selectedAddOns,
      addOnsExtraPrice: addOnsExtraPrice,
    );
  }
}
