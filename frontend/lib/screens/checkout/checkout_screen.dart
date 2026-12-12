import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/address_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../widgets/cart/order_summary.dart';
import '../../widgets/checkout/address_card.dart';
import '../../widgets/checkout/payment_method_card.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/common/custom_empty_state.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _formKey = GlobalKey<FormState>();
  late TextEditingController _nameController;
  late TextEditingController _phoneController;
  String _paymentMethod = 'Cash on Delivery';
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    final cart = context.read<CartProvider>();
    _nameController = TextEditingController(text: cart.customerName);
    _phoneController = TextEditingController(text: cart.customerPhone);
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  void _selectPaymentMethod(String method) {
    if (_paymentMethod == method) return;
    setState(() => _paymentMethod = method);
  }

  void _openAddressEditor(CartProvider cart, {AddressModel? existing}) {
    final labelCtrl = TextEditingController(text: existing?.label ?? 'Home');
    final addrCtrl = TextEditingController(text: existing?.fullAddress ?? '');
    final landmarkCtrl = TextEditingController(text: existing?.landmark ?? '');

    showAppBottomSheet<void>(
      context,
      isScrollControlled: true,
      builder: (sheetContext) {
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              existing == null ? 'Add Delivery Address' : 'Edit Address',
              style: AppTextStyles.h2,
            ),
            const SizedBox(height: 14),
            TextField(
              controller: labelCtrl,
              decoration: const InputDecoration(
                labelText: 'Label (e.g. Home, Work)',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: addrCtrl,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'Full Address'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: landmarkCtrl,
              decoration: const InputDecoration(
                labelText: 'Landmark (Optional)',
              ),
            ),
            const SizedBox(height: 16),
            CustomAppButton(
              label: 'Save Address',
              onPressed: () {
                if (addrCtrl.text.trim().isEmpty) return;
                final updated = AddressModel(
                  id: existing?.id ??
                      'addr_${DateTime.now().millisecondsSinceEpoch}',
                  label: labelCtrl.text.trim().isEmpty
                      ? 'Home'
                      : labelCtrl.text.trim(),
                  fullAddress: addrCtrl.text.trim(),
                  landmark: landmarkCtrl.text.trim(),
                  isDefault: existing?.isDefault ?? false,
                );
                cart.addOrUpdateAddress(updated);
                Navigator.pop(sheetContext);
              },
            ),
          ],
        );
      },
    ).whenComplete(() {
      labelCtrl.dispose();
      addrCtrl.dispose();
      landmarkCtrl.dispose();
    });
  }

  Future<void> _placeOrder(CartProvider cart, MenuProvider menu) async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    for (final item in cart.items) {
      final unavailableReason = menu.unavailableReasonForFood(item.food);
      if (unavailableReason != null) {
        showAppSnackBar(context, '${item.food.name}: $unavailableReason');
        return;
      }
    }

    setState(() => _submitting = true);
    final result = await cart.submitOrderWithValidation(
      customerName: _nameController.text.trim(),
      customerPhone: _phoneController.text.trim(),
      deliveryAddress: cart.selectedAddress.fullAddress,
      paymentMethod: _paymentMethod,
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (result.error != null || result.order == null) {
      await menu.refreshAvailabilityOnly();
      if (!mounted) return;
      showAppSnackBar(
        context,
        result.error ?? 'Selected meal is currently unavailable.',
      );
      return;
    }

    final order = result.order!;
    showAppSnackBar(context, 'Order ${order.id} placed successfully!');
    context.go('/orders/${order.id}');
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartProvider>();
    final menu = context.watch<MenuProvider>();
    String? blockedReason;
    for (final item in cart.items) {
      final reason = menu.unavailableReasonForFood(item.food);
      if (reason != null) {
        blockedReason = '${item.food.name}: $reason';
        break;
      }
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Checkout')),
      bottomNavigationBar: cart.items.isEmpty
          ? null
          : BottomActionBar(
              child: CustomAppButton(
                label: _submitting
                    ? 'Validating Meal Availability...'
                    : blockedReason != null
                        ? 'Meal Window Closed'
                        : 'Place Order • ₹${cart.totalAmount.toStringAsFixed(2)}',
                icon: blockedReason != null
                    ? Icons.lock_clock_rounded
                    : Icons.check_circle_outline_rounded,
                onPressed: _submitting || blockedReason != null
                    ? null
                    : () => _placeOrder(cart, menu),
              ),
            ),
      body: cart.items.isEmpty
          ? CustomEmptyState(
              icon: Icons.shopping_cart_outlined,
              title: 'Nothing to checkout',
              subtitle: 'Add dishes to your cart before proceeding to checkout.',
              actionLabel: 'Back to Home',
              onAction: () => context.go('/'),
            )
          : SingleChildScrollView(
              padding: const EdgeInsets.all(AppDimensions.lg),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SurfaceCard(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Customer Details',
                            style: AppTextStyles.h3,
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: _nameController,
                            decoration: const InputDecoration(
                              labelText: 'Customer Name',
                              prefixIcon: Icon(Icons.person_outline_rounded),
                            ),
                            validator: (value) =>
                                value == null || value.trim().isEmpty
                                    ? 'Please enter customer name'
                                    : null,
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: _phoneController,
                            keyboardType: TextInputType.phone,
                            decoration: const InputDecoration(
                              labelText: 'Mobile Number',
                              prefixIcon: Icon(Icons.phone_outlined),
                            ),
                            validator: (value) =>
                                value == null || value.trim().length < 8
                                    ? 'Please enter a valid mobile number'
                                    : null,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    Row(
                      children: [
                        const Expanded(
                          child: Text(
                            'Delivery Address',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTextStyles.h3,
                          ),
                        ),
                        TextButton.icon(
                          onPressed: () => _openAddressEditor(cart),
                          icon: const Icon(Icons.add_rounded, size: 18),
                          label: const Text('Add New'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    ...cart.addresses.map(
                      (address) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: AddressCard(
                          address: address,
                          isSelected: cart.selectedAddress.id == address.id,
                          onSelect: () => cart.selectAddress(address.id),
                          onEdit: () =>
                              _openAddressEditor(cart, existing: address),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text('Payment Method', style: AppTextStyles.h3),
                    const SizedBox(height: 10),
                    PaymentMethodCard(
                      title: 'Cash on Delivery',
                      subtitle: 'Pay with cash or UPI upon delivery',
                      icon: Icons.payments_outlined,
                      isSelected: _paymentMethod == 'Cash on Delivery',
                      onTap: () => _selectPaymentMethod('Cash on Delivery'),
                    ),
                    const SizedBox(height: 10),
                    PaymentMethodCard(
                      title: 'Online Payment',
                      subtitle: 'UPI, Credit / Debit Cards & Wallets (UI)',
                      icon: Icons.account_balance_wallet_outlined,
                      isSelected: _paymentMethod == 'Online Payment',
                      onTap: () => _selectPaymentMethod('Online Payment'),
                    ),
                    const SizedBox(height: 18),
                    OrderSummary(
                      subtotal: cart.subtotal,
                      deliveryCharge: cart.deliveryCharge,
                      tax: cart.tax,
                      discount: cart.discount,
                      total: cart.totalAmount,
                      appliedCouponCode: cart.appliedCoupon?.code,
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
    );
  }
}
