import '../models/address_model.dart';
import '../models/order_model.dart';

class DummyOrderData {
  const DummyOrderData._();

  static const String defaultCustomerName = 'Aarav Sharma';
  static const String defaultCustomerPhone = '+91 98765 43210';
  static const String defaultCustomerEmail = 'aarav.sharma@example.com';

  static const List<AddressModel> savedAddresses = [
    AddressModel(
      id: 'addr_1',
      label: 'Home',
      fullAddress: 'Flat 402, Sunshine Residency, 12th Main, Indiranagar, Bengaluru',
      landmark: 'Near Metro Station Pillar 44',
      isDefault: true,
    ),
    AddressModel(
      id: 'addr_2',
      label: 'Work',
      fullAddress: 'Floor 5, TechPark One, 4th Block, Koramangala, Bengaluru',
      landmark: 'Opposite Sony World Signal',
    ),
  ];

  static const List<OrderModel> initialOrders = [
    OrderModel(
      id: 'SC-10428',
      items: [
        OrderItemSummary(
          name: 'Hyderabadi Dum Biryani',
          quantity: 1,
          price: 329,
          isVeg: false,
          customization: 'Regular',
        ),
        OrderItemSummary(
          name: 'Signature Mango Lassi',
          quantity: 1,
          price: 129,
          isVeg: true,
          customization: '300 ml',
        ),
      ],
      subtotal: 458,
      deliveryCharge: 0,
      tax: 22.9,
      discount: 91.6,
      totalAmount: 389.3,
      orderDate: 'Today, 1:15 PM',
      estimatedDeliveryTime: '18 mins remaining',
      status: OrderStatus.preparing,
      deliveryAddress:
          'Flat 402, Sunshine Residency, 12th Main, Indiranagar, Bengaluru',
      paymentMethod: 'Online Payment (UPI)',
      customerName: defaultCustomerName,
      customerPhone: defaultCustomerPhone,
    ),
    OrderModel(
      id: 'SC-10391',
      items: [
        OrderItemSummary(
          name: 'Paneer Tikka Makhani Bowl',
          quantity: 2,
          price: 269,
          isVeg: true,
          customization: 'Regular',
        ),
        OrderItemSummary(
          name: 'Belgian Choco Lava Cake',
          quantity: 1,
          price: 179,
          isVeg: true,
          customization: 'Single',
        ),
      ],
      subtotal: 717,
      deliveryCharge: 0,
      tax: 35.85,
      discount: 150,
      totalAmount: 602.85,
      orderDate: '06 Dec 2026, 8:20 PM',
      estimatedDeliveryTime: 'Delivered on time',
      status: OrderStatus.delivered,
      deliveryAddress:
          'Flat 402, Sunshine Residency, 12th Main, Indiranagar, Bengaluru',
      paymentMethod: 'Cash on Delivery',
      customerName: defaultCustomerName,
      customerPhone: defaultCustomerPhone,
    ),
    OrderModel(
      id: 'SC-10312',
      items: [
        OrderItemSummary(
          name: 'Crispy Ghee Masala Dosa',
          quantity: 2,
          price: 149,
          isVeg: true,
          customization: 'Regular',
        ),
        OrderItemSummary(
          name: 'Iced Caramel Cold Brew',
          quantity: 1,
          price: 169,
          isVeg: true,
          customization: 'Regular',
        ),
      ],
      subtotal: 467,
      deliveryCharge: 30,
      tax: 23.35,
      discount: 0,
      totalAmount: 520.35,
      orderDate: '02 Dec 2026, 9:10 AM',
      estimatedDeliveryTime: 'Delivered in 24 mins',
      status: OrderStatus.delivered,
      deliveryAddress:
          'Floor 5, TechPark One, 4th Block, Koramangala, Bengaluru',
      paymentMethod: 'Online Payment (Card)',
      customerName: defaultCustomerName,
      customerPhone: defaultCustomerPhone,
    ),
  ];
}
