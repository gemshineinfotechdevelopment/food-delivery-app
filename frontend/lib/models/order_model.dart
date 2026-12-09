/// Delivery lifecycle stages shown in Order History and Order Tracking.
enum OrderStatus {
  placed,
  confirmed,
  preparing,
  outForDelivery,
  delivered;

  String get label {
    switch (this) {
      case OrderStatus.placed:
        return 'Order Placed';
      case OrderStatus.confirmed:
        return 'Confirmed';
      case OrderStatus.preparing:
        return 'Preparing';
      case OrderStatus.outForDelivery:
        return 'Out for Delivery';
      case OrderStatus.delivered:
        return 'Delivered';
    }
  }
}

class OrderItemSummary {
  const OrderItemSummary({
    required this.name,
    required this.quantity,
    required this.price,
    required this.isVeg,
    this.customization,
  });

  final String name;
  final int quantity;
  final double price;
  final bool isVeg;
  final String? customization;
}

class OrderModel {
  const OrderModel({
    required this.id,
    required this.items,
    required this.subtotal,
    required this.deliveryCharge,
    required this.tax,
    required this.discount,
    required this.totalAmount,
    required this.orderDate,
    required this.estimatedDeliveryTime,
    required this.status,
    required this.deliveryAddress,
    required this.paymentMethod,
    required this.customerName,
    required this.customerPhone,
  });

  final String id;
  final List<OrderItemSummary> items;
  final double subtotal;
  final double deliveryCharge;
  final double tax;
  final double discount;
  final double totalAmount;
  final String orderDate;
  final String estimatedDeliveryTime;
  final OrderStatus status;
  final String deliveryAddress;
  final String paymentMethod;
  final String customerName;
  final String customerPhone;
}
