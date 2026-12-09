import '../data/dummy_food_data.dart';
import '../models/cart_item_model.dart';

/// Pure calculation service for cart pricing, taxes, delivery fees, and coupons.
class CartService {
  const CartService();

  static const double freeDeliveryThreshold = 299;
  static const double standardDeliveryFee = 35;
  static const double gstRate = 0.05;

  double calculateSubtotal(List<CartItemModel> items) {
    return items.fold(0, (sum, item) => sum + item.lineTotal);
  }

  double calculateDeliveryCharge(double subtotal) {
    if (subtotal <= 0 || subtotal >= freeDeliveryThreshold) {
      return 0;
    }
    return standardDeliveryFee;
  }

  double calculateTax(double subtotal) {
    return subtotal * gstRate;
  }

  double calculateCouponDiscount(double subtotal, CouponModel? coupon) {
    if (coupon == null || subtotal < coupon.minOrder) {
      return 0;
    }
    final rawDiscount = coupon.discountPercent >= 100
        ? coupon.maxDiscount
        : subtotal * (coupon.discountPercent / 100);
    return rawDiscount > coupon.maxDiscount ? coupon.maxDiscount : rawDiscount;
  }

  double calculateTotal({
    required double subtotal,
    required double deliveryCharge,
    required double tax,
    required double discount,
  }) {
    final total = subtotal + deliveryCharge + tax - discount;
    return total < 0 ? 0 : total;
  }

  CouponModel? findCouponByCode(String code) {
    final normalized = code.trim().toUpperCase();
    for (final coupon in DummyFoodData.coupons) {
      if (coupon.code == normalized) {
        return coupon;
      }
    }
    return null;
  }
}
