import 'dart:async';
import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import '../data/dummy_food_data.dart';
import '../models/address_model.dart';
import '../models/auth_user_model.dart';
import '../models/cart_item_model.dart';
import '../models/food_model.dart';
import '../models/meal_time_model.dart';
import '../models/order_model.dart';
import '../services/api_service.dart';
import '../services/cart_service.dart';
import '../services/session_store.dart';

/// Central Provider managing cart state, coupons, addresses, searches, and orders.
class CartProvider extends ChangeNotifier {
  CartProvider({
    CartService? cartService,
    SessionStore? sessionStore,
  })  : _cartService = cartService ?? const CartService(),
        _sessionStore = sessionStore ?? createSessionStore() {
    _restoreFromCache();
  }

  static const String _sessionCookieName = 'sc_session';
  static const String _phoneCookieName = 'sc_phone';
  static const String _cacheKey = 'sc_app_cache_v1';

  final CartService _cartService;
  final SessionStore _sessionStore;

  final List<CartItemModel> _items = [];
  final List<OrderModel> _orders = [];
  final List<AddressModel> _addresses = [];
  final List<String> _recentSearches = List.of(DummyFoodData.recentSearches);
  Timer? _orderPollingTimer;
  bool _isSyncingOrders = false;

  static final RegExp _placeholderCustomerNameRegex = RegExp(
    r'^Customer\s+\d{4}$',
    caseSensitive: false,
  );

  /// Strips auto-generated placeholder names such as "Customer 3210" so
  /// first-time customers see an empty Customer Name input at Checkout.
  static String sanitizeCustomerName(String name) {
    final trimmed = name.trim();
    if (_placeholderCustomerNameRegex.hasMatch(trimmed)) return '';
    return trimmed;
  }

  List<CouponModel> _availableCoupons = List.of(DummyFoodData.coupons);
  CouponModel? _appliedCoupon;
  String _selectedAddressId = '';
  String _customerName = '';
  String _customerPhone = '';
  String _customerEmail = '';
  bool _isLoggedIn = false;

  List<CartItemModel> get items => List.unmodifiable(_items);
  List<OrderModel> get orders => List.unmodifiable(_orders);
  List<AddressModel> get addresses => List.unmodifiable(_addresses);
  List<String> get recentSearches => List.unmodifiable(_recentSearches);
  List<CouponModel> get availableCoupons => List.unmodifiable(_availableCoupons);
  CouponModel? get appliedCoupon => _appliedCoupon;

  String get customerName => _customerName;
  String get customerPhone => _customerPhone;
  String get customerEmail => _customerEmail;
  bool get isLoggedIn => _isLoggedIn;
  bool get hasSavedAddress => _addresses.isNotEmpty;
  bool get isFirstTimeCustomer =>
      _customerName.trim().isEmpty || _addresses.isEmpty;

  AddressModel? get selectedAddressOrNull {
    if (_addresses.isEmpty) return null;
    for (final addr in _addresses) {
      if (addr.id == _selectedAddressId) return addr;
    }
    return _addresses.first;
  }

  AddressModel get selectedAddress =>
      selectedAddressOrNull ??
      const AddressModel(
        id: '',
        label: 'Add Address',
        fullAddress: 'Enter delivery address',
        landmark: '',
      );

  int get totalItemCount =>
      _items.fold(0, (sum, item) => sum + item.quantity);

  double get subtotal => _cartService.calculateSubtotal(_items);

  double get deliveryCharge =>
      _cartService.calculateDeliveryCharge(subtotal);

  double get tax => _cartService.calculateTax(subtotal);

  double get discount =>
      _cartService.calculateCouponDiscount(subtotal, _appliedCoupon);

  double get totalAmount => _cartService.calculateTotal(
        subtotal: subtotal,
        deliveryCharge: deliveryCharge,
        tax: tax,
        discount: discount,
      );

  int getQuantityForFood(String foodId) {
    return _items
        .where((item) => item.food.id == foodId)
        .fold(0, (sum, item) => sum + item.quantity);
  }

  String _buildCartKey(
    String foodId,
    String portion,
    List<String> addOns,
  ) {
    final sortedAddOns = List<String>.from(addOns)..sort();
    return '$foodId|$portion|${sortedAddOns.join(',')}';
  }

  void addItem(
    FoodModel food, {
    int quantity = 1,
    String selectedPortion = 'Regular',
    double portionExtraPrice = 0,
    List<String> selectedAddOns = const [],
    double addOnsExtraPrice = 0,
  }) {
    final key = _buildCartKey(food.id, selectedPortion, selectedAddOns);
    final index = _items.indexWhere((item) => item.key == key);

    if (index >= 0) {
      _items[index] = _items[index].copyWith(
        quantity: _items[index].quantity + quantity,
      );
    } else {
      _items.add(
        CartItemModel(
          key: key,
          food: food,
          quantity: quantity,
          selectedPortion: selectedPortion,
          portionExtraPrice: portionExtraPrice,
          selectedAddOns: List<String>.from(selectedAddOns),
          addOnsExtraPrice: addOnsExtraPrice,
        ),
      );
    }
    _persistAndNotify();
  }

  void incrementItem(String key) {
    final index = _items.indexWhere((item) => item.key == key);
    if (index >= 0) {
      _items[index] = _items[index].copyWith(
        quantity: _items[index].quantity + 1,
      );
      _persistAndNotify();
    }
  }

  void decrementItem(String key) {
    final index = _items.indexWhere((item) => item.key == key);
    if (index >= 0) {
      final current = _items[index].quantity;
      if (current <= 1) {
        _items.removeAt(index);
      } else {
        _items[index] = _items[index].copyWith(quantity: current - 1);
      }
      _validateCouponAfterCartChange();
      _persistAndNotify();
    }
  }

  void incrementFoodSimple(FoodModel food) {
    final index = _items.indexWhere((item) => item.food.id == food.id);
    if (index >= 0) {
      incrementItem(_items[index].key);
    } else {
      addItem(
        food,
        selectedPortion: food.portionOptions.first.label,
        portionExtraPrice: food.portionOptions.first.extraPrice,
      );
    }
  }

  void decrementFoodSimple(FoodModel food) {
    final index = _items.lastIndexWhere((item) => item.food.id == food.id);
    if (index >= 0) {
      decrementItem(_items[index].key);
    }
  }

  void removeItem(String key) {
    _items.removeWhere((item) => item.key == key);
    _validateCouponAfterCartChange();
    _persistAndNotify();
  }

  void clearCart() {
    if (_items.isEmpty && _appliedCoupon == null) return;
    _items.clear();
    _appliedCoupon = null;
    _persistAndNotify();
  }

  void _validateCouponAfterCartChange() {
    if (_appliedCoupon != null && subtotal < _appliedCoupon!.minOrder) {
      _appliedCoupon = null;
    }
  }

  void syncCoupons(List<CouponModel> coupons) {
    _availableCoupons = List.of(coupons);
    if (_appliedCoupon != null) {
      final refreshed =
          _cartService.findCouponByCode(_appliedCoupon!.code, _availableCoupons);
      if (refreshed == null || subtotal < refreshed.minOrder) {
        _appliedCoupon = null;
      } else {
        _appliedCoupon = refreshed;
      }
    }
    notifyListeners();
  }

  /// Returns null on success or a human-readable validation error message.
  String? applyCoupon(String code) {
    final coupon = _cartService.findCouponByCode(code, _availableCoupons);
    if (coupon == null) {
      if (_availableCoupons.isEmpty) {
        return 'Invalid coupon code.';
      }
      final sampleCodes = _availableCoupons.take(3).map((c) => c.code).join(', ');
      return 'Invalid coupon code. Try $sampleCodes.';
    }
    if (subtotal < coupon.minOrder) {
      return 'Add ₹${(coupon.minOrder - subtotal).ceil()} more to use ${coupon.code}.';
    }
    _appliedCoupon = coupon;
    _persistAndNotify();
    return null;
  }

  void removeCoupon() {
    if (_appliedCoupon == null) return;
    _appliedCoupon = null;
    _persistAndNotify();
  }

  void addRecentSearch(String query) {
    final trimmed = query.trim();
    if (trimmed.isEmpty) return;
    _recentSearches.removeWhere(
      (entry) => entry.toLowerCase() == trimmed.toLowerCase(),
    );
    _recentSearches.insert(0, trimmed);
    if (_recentSearches.length > 6) {
      _recentSearches.removeLast();
    }
    _persistAndNotify();
  }

  void removeRecentSearch(String query) {
    _recentSearches.remove(query);
    _persistAndNotify();
  }

  void selectAddress(String addressId) {
    if (_selectedAddressId == addressId) return;
    _selectedAddressId = addressId;
    _persistAndNotify();
  }

  void addOrUpdateAddress(AddressModel address) {
    final index = _addresses.indexWhere((a) => a.id == address.id);
    if (index >= 0) {
      _addresses[index] = address;
    } else {
      _addresses.insert(0, address);
    }
    _selectedAddressId = address.id;
    _persistAndNotify();
    _syncCustomerProfileToBackend();
  }

  void updateProfile({
    required String name,
    required String phone,
    String email = '',
  }) {
    _customerName = name.trim();
    _customerPhone = phone.trim();
    _customerEmail = email.trim();
    _persistAndNotify();
    _syncCustomerProfileToBackend();
  }

  /// Logs the user in with a verified 10-digit mobile number, resets stale state for a new user, and restores DB profile if returning.
  bool loginWithPhone(
    String rawPhone, {
    CustomerUserModel? verifiedUser,
  }) {
    final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
    final normalizedDigits =
        digits.length == 12 && digits.startsWith('91')
            ? digits.substring(2)
            : digits;
    if (normalizedDigits.length != 10) return false;

    final formattedPhone = verifiedUser != null && verifiedUser.phone.isNotEmpty
        ? verifiedUser.phone
        : '+91 ${normalizedDigits.substring(0, 5)} ${normalizedDigits.substring(5)}';
    final isDifferentUser = _customerPhone != formattedPhone;
    _customerPhone = formattedPhone;
    if (isDifferentUser) {
      _customerName = '';
      _customerEmail = '';
      _addresses.clear();
      _orders.clear();
      _selectedAddressId = '';
    }
    if (verifiedUser != null) {
      final verifiedName = sanitizeCustomerName(verifiedUser.name);
      if (verifiedName.isNotEmpty) {
        _customerName = verifiedName;
      }
      if (verifiedUser.email.trim().isNotEmpty) {
        _customerEmail = verifiedUser.email.trim();
      }
    }
    _isLoggedIn = true;
    _persistAndNotify();
    unawaited(syncCustomerProfileFromBackend());
    unawaited(syncOrdersFromBackend());
    return true;
  }

  void startOrderStatusPolling({
    Duration interval = const Duration(seconds: 5),
  }) {
    _orderPollingTimer?.cancel();
    if (_isLoggedIn) {
      unawaited(syncOrdersFromBackend());
    }
    _orderPollingTimer = Timer.periodic(interval, (_) {
      if (_isLoggedIn) {
        unawaited(syncOrdersFromBackend());
      }
    });
  }

  void stopOrderStatusPolling() {
    _orderPollingTimer?.cancel();
    _orderPollingTimer = null;
  }

  @override
  void dispose() {
    stopOrderStatusPolling();
    super.dispose();
  }

  Future<void> syncCustomerProfileFromBackend() async {
    final phone = _customerPhone.trim();
    if (!_isLoggedIn || phone.isEmpty) return;

    try {
      final profile = await ApiService.fetchCustomerProfile(phone);
      if (!profile.found) return;

      var changed = false;
      final backendName = sanitizeCustomerName(profile.name);
      if (_customerName.trim().isEmpty && backendName.isNotEmpty) {
        _customerName = backendName;
        changed = true;
      }

      if (_addresses.isEmpty && profile.addresses.isNotEmpty) {
        for (var i = 0; i < profile.addresses.length; i++) {
          _addresses.add(
            AddressModel(
              id: 'db_addr_$i',
              label: i == 0 ? 'Home' : 'Saved ${i + 1}',
              fullAddress: profile.addresses[i],
              landmark: '',
              isDefault: i == 0,
            ),
          );
        }
        _selectedAddressId = _addresses.first.id;
        changed = true;
      }

      if (changed) {
        _persistAndNotify();
      }
    } catch (_) {
      // Keep local state when backend is unreachable
    }
  }

  void _syncCustomerProfileToBackend() {
    final phone = _customerPhone.trim();
    if (!_isLoggedIn || phone.isEmpty) return;
    if (_customerName.trim().isEmpty && _addresses.isEmpty) return;

    unawaited(
      ApiService.saveCustomerProfile(
        phone: phone,
        name: _customerName.trim().isNotEmpty ? _customerName.trim() : null,
        addresses: _addresses.isNotEmpty
            ? _addresses.map((a) => a.fullAddress).toList(growable: false)
            : null,
      ).catchError((_) {}),
    );
  }

  void logout() {
    if (!_isLoggedIn) return;
    _isLoggedIn = false;
    _customerName = '';
    _customerPhone = '';
    _customerEmail = '';
    _addresses.clear();
    _orders.clear();
    _selectedAddressId = '';
    _items.clear();
    _appliedCoupon = null;
    _sessionStore.deleteCookie(_sessionCookieName);
    _sessionStore.deleteCookie(_phoneCookieName);
    _sessionStore.remove(_cacheKey);
    notifyListeners();
  }

  OrderModel? findOrderById(String id) {
    for (final order in _orders) {
      if (order.id == id) return order;
    }
    return null;
  }

  static OrderStatus _parseOrderStatus(String? raw) {
    switch (raw?.trim()) {
      case 'placed':
        return OrderStatus.placed;
      case 'confirmed':
        return OrderStatus.confirmed;
      case 'preparing':
        return OrderStatus.preparing;
      case 'outForDelivery':
        return OrderStatus.outForDelivery;
      case 'delivered':
        return OrderStatus.delivered;
      default:
        return OrderStatus.placed;
    }
  }

  static List<OrderItemSummary> _parseItemsSummary(
    String summaryText,
    double totalAmount,
  ) {
    final parts = summaryText
        .split(',')
        .map((s) => s.trim())
        .where((s) => s.isNotEmpty)
        .toList();
    if (parts.isEmpty) {
      return [
        OrderItemSummary(
          name: 'Order Items',
          quantity: 1,
          price: totalAmount,
          isVeg: true,
        ),
      ];
    }
    final perPart = totalAmount / parts.length;
    return parts.map((part) {
      final match = RegExp(r'^(.+?)\s*[×x]\s*(\d+)$').firstMatch(part);
      final name = match != null ? match.group(1)!.trim() : part;
      final qty = match != null ? (int.tryParse(match.group(2)!) ?? 1) : 1;
      return OrderItemSummary(
        name: name,
        quantity: qty,
        price: perPart,
        isVeg: true,
      );
    }).toList();
  }

  Future<void> syncOrdersFromBackend() async {
    final phone = _customerPhone.trim();
    final trackedIds =
        _orders.map((o) => o.id.trim()).where((id) => id.isNotEmpty).toList();
    if (!_isLoggedIn || (phone.isEmpty && trackedIds.isEmpty)) return;
    if (_isSyncingOrders) return;
    _isSyncingOrders = true;

    try {
      final remoteOrders = await ApiService.fetchOrdersByPhone(
        phone,
        orderIds: trackedIds,
      );
      if (remoteOrders.isEmpty) return;

      var changed = false;
      final existingIndex = <String, int>{
        for (var i = 0; i < _orders.length; i++) _orders[i].id: i,
      };

      for (final raw in remoteOrders) {
        final id = (raw['id'] ?? '').toString().trim();
        if (id.isEmpty) continue;
        final nextStatus = _parseOrderStatus(raw['status']?.toString());
        final total = (raw['totalAmount'] as num?)?.toDouble() ?? 0.0;
        final nextEstimated = nextStatus == OrderStatus.delivered
            ? 'Delivered'
            : '25-30 mins';

        final idx = existingIndex[id];
        if (idx != null) {
          final current = _orders[idx];
          if (current.status != nextStatus ||
              current.estimatedDeliveryTime != nextEstimated) {
            _orders[idx] = OrderModel(
              id: current.id,
              items: current.items,
              subtotal: current.subtotal,
              deliveryCharge: current.deliveryCharge,
              tax: current.tax,
              discount: current.discount,
              totalAmount: current.totalAmount,
              orderDate: current.orderDate,
              estimatedDeliveryTime: nextEstimated,
              status: nextStatus,
              deliveryAddress: current.deliveryAddress,
              paymentMethod: current.paymentMethod,
              customerName: current.customerName,
              customerPhone: current.customerPhone,
            );
            changed = true;
          }
        } else {
          final itemsSummary = (raw['itemsSummary'] ?? '').toString();
          _orders.add(
            OrderModel(
              id: id,
              items: _parseItemsSummary(itemsSummary, total),
              subtotal: total,
              deliveryCharge: 0,
              tax: 0,
              discount: 0,
              totalAmount: total,
              orderDate: (raw['orderDate'] ?? 'Recent').toString(),
              estimatedDeliveryTime: nextEstimated,
              status: nextStatus,
              deliveryAddress:
                  (raw['deliveryAddress'] ?? 'Saved Delivery Address').toString(),
              paymentMethod:
                  (raw['paymentMethod'] ?? 'Cash on Delivery').toString(),
              customerName: (raw['customerName'] ?? _customerName).toString(),
              customerPhone: (raw['customerPhone'] ?? phone).toString(),
            ),
          );
          changed = true;
        }
      }

      if (changed) {
        _persistAndNotify();
      }
    } catch (_) {
      // Keep local orders when backend is unavailable.
    } finally {
      _isSyncingOrders = false;
    }
  }

  /// Updates cart item food prices cleanly from live PostgreSQL catalog records.
  void syncPricesWithCatalog(List<FoodModel> liveFoods) {
    if (_items.isEmpty || liveFoods.isEmpty) return;
    final liveById = <String, FoodModel>{
      for (final f in liveFoods) f.id: f,
    };
    var changed = false;
    for (var i = 0; i < _items.length; i++) {
      final current = _items[i];
      final fresh = liveById[current.food.id];
      if (fresh == null) continue;
      if ((fresh.price - current.food.price).abs() > 0.001 ||
          fresh.originalPrice != current.food.originalPrice ||
          fresh.name != current.food.name) {
        _items[i] = CartItemModel(
          key: current.key,
          food: fresh,
          quantity: current.quantity,
          selectedPortion: current.selectedPortion,
          portionExtraPrice: current.portionExtraPrice,
          selectedAddOns: current.selectedAddOns,
          addOnsExtraPrice: current.addOnsExtraPrice,
        );
        changed = true;
      }
    }
    if (changed) {
      _validateCouponAfterCartChange();
      _persistAndNotify();
    }
  }

  Future<({OrderModel? order, String? error, bool priceMismatch})>
      submitOrderWithValidation({
    required String customerName,
    required String customerPhone,
    required String deliveryAddress,
    required String paymentMethod,
  }) async {
    final orderId = '${10001 + _orders.length}';
    final itemsPayload = _items
        .map(
          (cartItem) => <String, dynamic>{
            'foodId': cartItem.food.id,
            'name': cartItem.food.name,
            'quantity': cartItem.quantity,
            'price': cartItem.food.price,
            'selectedPortion': cartItem.selectedPortion,
            if (cartItem.selectedAddOns.isNotEmpty)
              'selectedAddOns': cartItem.selectedAddOns,
          },
        )
        .toList();
    final itemsSummary = _items
        .map((item) => '${item.food.name} × ${item.quantity}')
        .join(', ');

    final trimmedName = customerName.trim();
    final trimmedPhone = customerPhone.trim();

    final formattedTime = _formatOrderTimestamp();
    var resolvedOrderId = orderId;
    var resolvedOrderDate = formattedTime;
    OrderStatus resolvedStatus = OrderStatus.placed;
    try {
      final serverResult = await ApiService.submitOrder(
        id: orderId,
        customerName: trimmedName,
        customerPhone: trimmedPhone,
        deliveryAddress: deliveryAddress,
        itemsSummary: itemsSummary,
        totalAmount: totalAmount,
        paymentMethod: paymentMethod,
        orderDate: formattedTime,
        couponCode: _appliedCoupon?.code,
        items: itemsPayload,
      );
      if (serverResult?.orderId != null &&
          serverResult!.orderId!.trim().isNotEmpty) {
        resolvedOrderId = serverResult.orderId!.trim();
      }
      if (serverResult?.orderDate != null &&
          serverResult!.orderDate!.trim().isNotEmpty) {
        resolvedOrderDate = serverResult.orderDate!.trim();
      }
      if (serverResult?.status != null &&
          serverResult!.status!.trim().isNotEmpty) {
        resolvedStatus = _parseOrderStatus(serverResult.status);
      }
    } on OrderRejectedException catch (e) {
      return (
        order: null,
        error: e.message,
        priceMismatch: e.isPriceMismatch,
      );
    } catch (_) {
      // Offline / local fallback: allow local placement if backend is unreachable
    }

    final order = _recordPlacedOrder(
      orderId: resolvedOrderId,
      customerName: customerName,
      customerPhone: customerPhone,
      deliveryAddress: deliveryAddress,
      paymentMethod: paymentMethod,
      orderDate: resolvedOrderDate,
      status: resolvedStatus,
    );
    return (order: order, error: null, priceMismatch: false);
  }

  OrderModel placeOrder({
    required String customerName,
    required String customerPhone,
    required String deliveryAddress,
    required String paymentMethod,
  }) {
    final orderId = '${10001 + _orders.length}';
    final couponCode = _appliedCoupon?.code;
    final itemsPayload = _items
        .map(
          (cartItem) => <String, dynamic>{
            'foodId': cartItem.food.id,
            'name': cartItem.food.name,
            'quantity': cartItem.quantity,
            'price': cartItem.food.price,
            'selectedPortion': cartItem.selectedPortion,
            if (cartItem.selectedAddOns.isNotEmpty)
              'selectedAddOns': cartItem.selectedAddOns,
          },
        )
        .toList();
    final order = _recordPlacedOrder(
      orderId: orderId,
      customerName: customerName,
      customerPhone: customerPhone,
      deliveryAddress: deliveryAddress,
      paymentMethod: paymentMethod,
    );

    final itemsSummary = order.items
        .map((item) => '${item.name} × ${item.quantity}')
        .join(', ');

    // Sync order asynchronously to Next.js + Supabase backend
    ApiService.submitOrder(
      id: order.id,
      customerName: customerName,
      customerPhone: customerPhone,
      deliveryAddress: deliveryAddress,
      itemsSummary: itemsSummary,
      totalAmount: order.totalAmount,
      paymentMethod: paymentMethod,
      orderDate: order.orderDate,
      couponCode: couponCode,
      items: itemsPayload,
    ).catchError((_) => null);

    return order;
  }

  static String _formatOrderTimestamp([DateTime? istTime]) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    final now = istTime ?? MealTimeSlot.currentIstTime();
    final day = now.day.toString().padLeft(2, '0');
    final month = months[now.month - 1];
    final hour12 = now.hour % 12 == 0 ? 12 : now.hour % 12;
    final minute = now.minute.toString().padLeft(2, '0');
    final meridiem = now.hour >= 12 ? 'PM' : 'AM';
    return '$day $month ${now.year}, $hour12:$minute $meridiem';
  }

  OrderModel _recordPlacedOrder({
    required String orderId,
    required String customerName,
    required String customerPhone,
    required String deliveryAddress,
    required String paymentMethod,
    String? orderDate,
    OrderStatus status = OrderStatus.placed,
  }) {
    final resolvedDate =
        (orderDate != null && orderDate.trim().isNotEmpty)
            ? orderDate.trim()
            : _formatOrderTimestamp();
    final order = OrderModel(
      id: orderId,
      items: _items
          .map(
            (cartItem) => OrderItemSummary(
              name: cartItem.food.name,
              quantity: cartItem.quantity,
              price: cartItem.lineTotal,
              isVeg: cartItem.food.isVeg,
              customization: cartItem.customizationSummary,
            ),
          )
          .toList(),
      subtotal: subtotal,
      deliveryCharge: deliveryCharge,
      tax: tax,
      discount: discount,
      totalAmount: totalAmount,
      orderDate: resolvedDate,
      estimatedDeliveryTime: '25-30 mins',
      status: status,
      deliveryAddress: deliveryAddress,
      paymentMethod: paymentMethod,
      customerName: customerName,
      customerPhone: customerPhone,
    );

    _orders.insert(0, order);
    _items.clear();
    _appliedCoupon = null;
    _persistAndNotify();
    return order;
  }

  void _persistAndNotify() {
    _persistSessionAndCache();
    notifyListeners();
  }

  void _persistSessionAndCache() {
    if (!_isLoggedIn) {
      _sessionStore.deleteCookie(_sessionCookieName);
      _sessionStore.deleteCookie(_phoneCookieName);
      _sessionStore.remove(_cacheKey);
      return;
    }

    _sessionStore.writeCookie(_sessionCookieName, '1');
    _sessionStore.writeCookie(_phoneCookieName, _customerPhone);

    final payload = <String, dynamic>{
      'isLoggedIn': _isLoggedIn,
      'customerName': _customerName,
      'customerPhone': _customerPhone,
      'customerEmail': _customerEmail,
      'selectedAddressId': _selectedAddressId,
      'recentSearches': _recentSearches,
      'appliedCouponCode': _appliedCoupon?.code,
      'addresses': [
        for (final addr in _addresses)
          {
            'id': addr.id,
            'label': addr.label,
            'fullAddress': addr.fullAddress,
            'landmark': addr.landmark,
            'isDefault': addr.isDefault,
          },
      ],
      'cartItems': [
        for (final item in _items)
          {
            'foodId': item.food.id,
            'quantity': item.quantity,
            'selectedPortion': item.selectedPortion,
            'portionExtraPrice': item.portionExtraPrice,
            'selectedAddOns': item.selectedAddOns,
            'addOnsExtraPrice': item.addOnsExtraPrice,
          },
      ],
      'orders': [
        for (final order in _orders)
          {
            'id': order.id,
            'subtotal': order.subtotal,
            'deliveryCharge': order.deliveryCharge,
            'tax': order.tax,
            'discount': order.discount,
            'totalAmount': order.totalAmount,
            'orderDate': order.orderDate,
            'estimatedDeliveryTime': order.estimatedDeliveryTime,
            'status': order.status.name,
            'deliveryAddress': order.deliveryAddress,
            'paymentMethod': order.paymentMethod,
            'customerName': order.customerName,
            'customerPhone': order.customerPhone,
            'items': [
              for (final summary in order.items)
                {
                  'name': summary.name,
                  'quantity': summary.quantity,
                  'price': summary.price,
                  'isVeg': summary.isVeg,
                  'customization': summary.customization,
                },
            ],
          },
      ],
    };

    _sessionStore.write(_cacheKey, jsonEncode(payload));
  }

  void _restoreFromCache() {
    final sessionCookie = _sessionStore.readCookie(_sessionCookieName);
    final phoneCookie = _sessionStore.readCookie(_phoneCookieName);
    final rawCache = _sessionStore.read(_cacheKey);

    if (rawCache != null && rawCache.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawCache);
        if (decoded is Map<String, dynamic>) {
          final cachedLogin = decoded['isLoggedIn'] == true;
          _isLoggedIn = cachedLogin || sessionCookie == '1';

          final cachedName = decoded['customerName'];
          if (cachedName is String && cachedName.isNotEmpty) {
            _customerName = sanitizeCustomerName(cachedName);
          }

          final cachedPhone = decoded['customerPhone'];
          if (cachedPhone is String && cachedPhone.isNotEmpty) {
            _customerPhone = cachedPhone;
          } else if (phoneCookie != null && phoneCookie.isNotEmpty) {
            _customerPhone = phoneCookie;
          }

          final cachedEmail = decoded['customerEmail'];
          if (cachedEmail is String && cachedEmail.isNotEmpty) {
            _customerEmail = cachedEmail;
          }

          final cachedAddresses = decoded['addresses'];
          if (cachedAddresses is List && cachedAddresses.isNotEmpty) {
            final parsed = <AddressModel>[];
            for (final entry in cachedAddresses) {
              if (entry is Map) {
                final id = entry['id'];
                final label = entry['label'];
                final fullAddress = entry['fullAddress'];
                final landmark = entry['landmark'];
                if (id is String && label is String && fullAddress is String) {
                  parsed.add(
                    AddressModel(
                      id: id,
                      label: label,
                      fullAddress: fullAddress,
                      landmark: landmark is String ? landmark : '',
                      isDefault: entry['isDefault'] == true,
                    ),
                  );
                }
              }
            }
            if (parsed.isNotEmpty) {
              _addresses
                ..clear()
                ..addAll(parsed);
            }
          }

          final cachedAddrId = decoded['selectedAddressId'];
          if (cachedAddrId is String && cachedAddrId.isNotEmpty) {
            _selectedAddressId = cachedAddrId;
          }

          final cachedSearches = decoded['recentSearches'];
          if (cachedSearches is List) {
            _recentSearches
              ..clear()
              ..addAll(cachedSearches.whereType<String>());
          }

          final cachedItems = decoded['cartItems'];
          if (cachedItems is List) {
            _items.clear();
            for (final entry in cachedItems) {
              if (entry is! Map) continue;
              final foodId = entry['foodId'];
              final quantity = entry['quantity'];
              if (foodId is! String || quantity is! int || quantity <= 0) {
                continue;
              }
              final food = DummyFoodData.findById(foodId);
              if (food == null) continue;
              final portion = entry['selectedPortion'] is String
                  ? entry['selectedPortion'] as String
                  : 'Regular';
              final portionExtra = entry['portionExtraPrice'] is num
                  ? (entry['portionExtraPrice'] as num).toDouble()
                  : 0.0;
              final addOns = entry['selectedAddOns'] is List
                  ? (entry['selectedAddOns'] as List)
                      .whereType<String>()
                      .toList()
                  : const <String>[];
              final addOnsExtra = entry['addOnsExtraPrice'] is num
                  ? (entry['addOnsExtraPrice'] as num).toDouble()
                  : 0.0;
              final key = _buildCartKey(food.id, portion, addOns);
              _items.add(
                CartItemModel(
                  key: key,
                  food: food,
                  quantity: quantity,
                  selectedPortion: portion,
                  portionExtraPrice: portionExtra,
                  selectedAddOns: addOns,
                  addOnsExtraPrice: addOnsExtra,
                ),
              );
            }
          }

          final couponCode = decoded['appliedCouponCode'];
          if (couponCode is String && couponCode.isNotEmpty) {
            _appliedCoupon =
                _cartService.findCouponByCode(couponCode, _availableCoupons);
            _validateCouponAfterCartChange();
          }

          final cachedOrders = decoded['orders'];
          if (cachedOrders is List && cachedOrders.isNotEmpty) {
            final parsedOrders = <OrderModel>[];
            for (final entry in cachedOrders) {
              if (entry is! Map) continue;
              final id = entry['id'];
              final statusName = entry['status'];
              if (id is! String || statusName is! String) continue;
              final status = OrderStatus.values.firstWhere(
                (s) => s.name == statusName,
                orElse: () => OrderStatus.confirmed,
              );
              final rawItems = entry['items'];
              final items = <OrderItemSummary>[];
              if (rawItems is List) {
                for (final rawItem in rawItems) {
                  if (rawItem is! Map) continue;
                  final name = rawItem['name'];
                  final qty = rawItem['quantity'];
                  final price = rawItem['price'];
                  if (name is String && qty is int && price is num) {
                    items.add(
                      OrderItemSummary(
                        name: name,
                        quantity: qty,
                        price: price.toDouble(),
                        isVeg: rawItem['isVeg'] == true,
                        customization: rawItem['customization'] is String
                            ? rawItem['customization'] as String
                            : null,
                      ),
                    );
                  }
                }
              }
              parsedOrders.add(
                OrderModel(
                  id: id,
                  items: items,
                  subtotal: (entry['subtotal'] as num?)?.toDouble() ?? 0,
                  deliveryCharge:
                      (entry['deliveryCharge'] as num?)?.toDouble() ?? 0,
                  tax: (entry['tax'] as num?)?.toDouble() ?? 0,
                  discount: (entry['discount'] as num?)?.toDouble() ?? 0,
                  totalAmount: (entry['totalAmount'] as num?)?.toDouble() ?? 0,
                  orderDate: entry['orderDate'] as String? ?? '',
                  estimatedDeliveryTime:
                      entry['estimatedDeliveryTime'] as String? ?? '',
                  status: status,
                  deliveryAddress: entry['deliveryAddress'] as String? ?? '',
                  paymentMethod: entry['paymentMethod'] as String? ?? '',
                  customerName:
                      entry['customerName'] as String? ?? _customerName,
                  customerPhone:
                      entry['customerPhone'] as String? ?? _customerPhone,
                ),
              );
            }
            if (parsedOrders.isNotEmpty) {
              _orders
                ..clear()
                ..addAll(parsedOrders);
            }
          }
          if (_isLoggedIn && _customerPhone.isNotEmpty) {
            unawaited(syncCustomerProfileFromBackend());
          }
          return;
        }
      } catch (_) {}
    }

    if (sessionCookie == '1' &&
        phoneCookie != null &&
        phoneCookie.isNotEmpty) {
      _isLoggedIn = true;
      _customerPhone = phoneCookie;
      _persistSessionAndCache();
      unawaited(syncCustomerProfileFromBackend());
    }
  }
}
