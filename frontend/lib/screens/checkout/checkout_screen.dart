import 'package:flutter/services.dart';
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
  late TextEditingController _addressLabelController;
  late TextEditingController _addressLineController;
  late TextEditingController _landmarkController;
  final FocusNode _phoneFocusNode = FocusNode();
  String _paymentMethod = 'Cash on Delivery';
  bool _submitting = false;
  bool _hasAttemptedSubmit = false;
  bool _userEditedName = false;
  bool _userEditedPhone = false;
  String? _submitError;

  static final RegExp _alphaOnlyNameRegex = RegExp(r'^[a-zA-Z]+(?:\s+[a-zA-Z]+)*$');

  static bool _isValidAlphaName(String value) {
    final trimmed = value.trim();
    return trimmed.isNotEmpty && _alphaOnlyNameRegex.hasMatch(trimmed);
  }

  static String _extract10DigitPhone(String raw) {
    final digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.length == 12 && digits.startsWith('91')) {
      return digits.substring(2);
    }
    return digits;
  }

  static String _formatIndianPhone(String tenDigits) {
    return '+91 ${tenDigits.substring(0, 5)} ${tenDigits.substring(5)}';
  }

  @override
  void initState() {
    super.initState();
    final cart = context.read<CartProvider>();
    final initialName = CartProvider.sanitizeCustomerName(cart.customerName);
    _nameController = TextEditingController(
      text: _isValidAlphaName(initialName) ? initialName : '',
    );
    _phoneController = TextEditingController(text: cart.customerPhone);
    _addressLabelController = TextEditingController(text: 'Home');
    _addressLineController = TextEditingController();
    _landmarkController = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final menu = context.read<MenuProvider>();
      final cartRef = context.read<CartProvider>();
      if (menu.enforceMealTime) {
        menu.refreshMenu(showLoader: false).then((_) {
          if (mounted && menu.isBackendConnected) {
            cartRef.syncPricesWithCatalog(menu.allFoods);
          }
        });
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final cart = context.watch<CartProvider>();
    final sanitizedName = CartProvider.sanitizeCustomerName(cart.customerName);
    if (!_userEditedName &&
        _nameController.text.trim().isEmpty &&
        _isValidAlphaName(sanitizedName)) {
      _nameController.text = sanitizedName;
    }
    if (!_userEditedPhone &&
        _phoneController.text.trim().isEmpty &&
        cart.customerPhone.trim().isNotEmpty) {
      _phoneController.text = cart.customerPhone.trim();
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _addressLabelController.dispose();
    _addressLineController.dispose();
    _landmarkController.dispose();
    _phoneFocusNode.dispose();
    super.dispose();
  }

  void _selectPaymentMethod(String method) {
    if (_paymentMethod == method) return;
    setState(() => _paymentMethod = method);
  }

  void _openAddressEditor(CartProvider cart, {AddressModel? existing}) {
    showAddressEditorSheet(
      context,
      existing: existing,
      onSave: cart.addOrUpdateAddress,
    );
  }

  Future<void> _placeOrder(CartProvider cart, MenuProvider menu) async {
    if (!_hasAttemptedSubmit) {
      setState(() => _hasAttemptedSubmit = true);
    }
    if (!(_formKey.currentState?.validate() ?? false)) {
      setState(() {
        _submitError =
            'Please fill in the required Customer Details and Delivery Address above.';
      });
      return;
    }

    for (final item in cart.items) {
      final unavailableReason = menu.unavailableReasonForFood(item.food);
      if (unavailableReason != null) {
        final msg = '${item.food.name}: $unavailableReason';
        setState(() => _submitError = msg);
        showAppSnackBar(context, msg);
        return;
      }
    }

    setState(() => _submitError = null);

    final enteredName = _nameController.text.trim();
    final enteredPhoneDigits = _extract10DigitPhone(_phoneController.text);
    final formattedOrderPhone = enteredPhoneDigits.length == 10
        ? _formatIndianPhone(enteredPhoneDigits)
        : _phoneController.text.trim();
    final accountPhoneDigits = _extract10DigitPhone(cart.customerPhone);
    final isSameAccountPhone =
        accountPhoneDigits.isEmpty || enteredPhoneDigits == accountPhoneDigits;
    late final String deliveryAddress;

    if (!cart.hasSavedAddress) {
      final rawAddress = _addressLineController.text.trim();
      final rawLandmark = _landmarkController.text.trim();
      final rawLabel = _addressLabelController.text.trim();
      final newAddress = AddressModel(
        id: 'addr_${DateTime.now().millisecondsSinceEpoch}',
        label: rawLabel.isEmpty ? 'Home' : rawLabel,
        fullAddress: rawAddress,
        landmark: rawLandmark,
        isDefault: true,
      );
      cart.addOrUpdateAddress(newAddress);
      deliveryAddress = newAddress.fullAddress;
    } else {
      deliveryAddress = cart.selectedAddressOrNull!.fullAddress;
    }

    if (isSameAccountPhone || cart.customerName.trim().isEmpty) {
      cart.updateProfile(
        name: enteredName,
        phone: cart.customerPhone.trim().isNotEmpty
            ? cart.customerPhone
            : formattedOrderPhone,
      );
    }

    setState(() => _submitting = true);
    if (menu.enforceMealTime) {
      await menu.refreshMenu(showLoader: false);
      if (menu.isBackendConnected) {
        cart.syncPricesWithCatalog(menu.allFoods);
      }
    }
    final result = await cart.submitOrderWithValidation(
      customerName: enteredName,
      customerPhone: formattedOrderPhone,
      deliveryAddress: deliveryAddress,
      paymentMethod: _paymentMethod,
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (result.error != null || result.order == null) {
      if (result.priceMismatch) {
        await menu.refreshMenu(showLoader: false);
        if (menu.isBackendConnected) {
          cart.syncPricesWithCatalog(menu.allFoods);
        }
      } else {
        await menu.refreshAvailabilityOnly();
      }
      if (!mounted) return;
      final errorMsg = result.error ?? 'Selected meal is currently unavailable.';
      setState(() => _submitError = errorMsg);
      showAppSnackBar(
        context,
        errorMsg,
      );
      return;
    }

    final order = result.order!;
    showAppSnackBar(context, 'Order ${order.id} placed successfully!');
    context.go('/orders/${order.id}');
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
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
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_submitError != null) ...[
                    Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.nonVegRed.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: AppColors.nonVegRed.withValues(alpha: 0.35),
                        ),
                      ),
                      child: Text(
                        _submitError!,
                        style: const TextStyle(
                          color: AppColors.nonVegRed,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                  CustomAppButton(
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
                ],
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
                autovalidateMode: _hasAttemptedSubmit
                    ? AutovalidateMode.onUserInteraction
                    : AutovalidateMode.disabled,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SurfaceCard(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Customer Details',
                            style: AppTextStyles.h3,
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            key: const Key('checkout_customer_name_field'),
                            controller: _nameController,
                            keyboardType: TextInputType.name,
                            textCapitalization: TextCapitalization.words,
                            onChanged: (_) => _userEditedName = true,
                            inputFormatters: [
                              FilteringTextInputFormatter.allow(
                                RegExp(r'[a-zA-Z\s]'),
                              ),
                            ],
                            decoration: const InputDecoration(
                              label: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text('Customer Name'),
                                  Text(
                                    ' *',
                                    style: TextStyle(color: AppColors.nonVegRed),
                                  ),
                                ],
                              ),
                              hintText: 'Enter customer name (letters only)',
                              prefixIcon: Icon(Icons.person_outline_rounded),
                            ),
                            validator: (value) {
                              final trimmed = value?.trim() ?? '';
                              if (trimmed.isEmpty) {
                                return 'Customer name is required';
                              }
                              if (!_alphaOnlyNameRegex.hasMatch(trimmed)) {
                                return 'Only alphabetic characters are allowed';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            key: const Key('checkout_customer_phone_field'),
                            controller: _phoneController,
                            focusNode: _phoneFocusNode,
                            keyboardType: TextInputType.phone,
                            inputFormatters: [
                              FilteringTextInputFormatter.allow(
                                RegExp(r'[\d+\s-]'),
                              ),
                            ],
                            onChanged: (_) => setState(() {
                              _userEditedPhone = true;
                            }),
                            decoration: InputDecoration(
                              labelText: 'Mobile Number *',
                              hintText: 'Enter 10-digit mobile number',
                              helperText:
                                  'Editable — change number if ordering for someone else',
                              prefixIcon: const Icon(Icons.phone_outlined),
                              suffixIcon: cart.customerPhone.trim().isEmpty
                                  ? null
                                  : _extract10DigitPhone(
                                            _phoneController.text,
                                          ) ==
                                          _extract10DigitPhone(
                                            cart.customerPhone,
                                          )
                                      ? TextButton(
                                          key: const Key(
                                            'checkout_change_phone_button',
                                          ),
                                          onPressed: () {
                                            setState(() {
                                              _userEditedPhone = true;
                                              _phoneController.clear();
                                            });
                                            _phoneFocusNode.requestFocus();
                                          },
                                          child: const Text('Change'),
                                        )
                                      : TextButton(
                                          key: const Key(
                                            'checkout_use_my_phone_button',
                                          ),
                                          onPressed: () {
                                            setState(() {
                                              _userEditedPhone = false;
                                              _phoneController.text =
                                                  cart.customerPhone;
                                            });
                                          },
                                          child: const Text('Use Mine'),
                                        ),
                            ),
                            validator: (value) {
                              final digits = _extract10DigitPhone(value ?? '');
                              if (digits.length != 10 ||
                                  digits == '0000000000') {
                                return 'Please enter a valid 10-digit mobile number';
                              }
                              return null;
                            },
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Delivery Address',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTextStyles.h3,
                          ),
                        ),
                        if (cart.hasSavedAddress)
                          TextButton.icon(
                            onPressed: () => _openAddressEditor(cart),
                            icon: const Icon(Icons.add_rounded, size: 18),
                            label: const Text('Add New'),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    if (!cart.hasSavedAddress)
                      SurfaceCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            TextFormField(
                              controller: _addressLabelController,
                              decoration: const InputDecoration(
                                labelText: 'Address Label (e.g. Home, Work)',
                                prefixIcon: Icon(Icons.bookmark_border_rounded),
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _addressLineController,
                              maxLines: 2,
                              decoration: const InputDecoration(
                                labelText: 'Delivery Address *',
                                hintText:
                                    'House/Flat No, Street, Area, City',
                                prefixIcon: Icon(Icons.location_on_outlined),
                              ),
                              validator: (value) =>
                                  value == null || value.trim().isEmpty
                                      ? 'Please enter your delivery address'
                                      : null,
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _landmarkController,
                              decoration: const InputDecoration(
                                labelText: 'Landmark (Optional)',
                                prefixIcon: Icon(Icons.near_me_outlined),
                              ),
                            ),
                          ],
                        ),
                      )
                    else
                      ...cart.addresses.map(
                        (address) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: AddressCard(
                            address: address,
                            isSelected: cart.selectedAddressOrNull?.id == address.id,
                            onSelect: () => cart.selectAddress(address.id),
                            onEdit: () =>
                                _openAddressEditor(cart, existing: address),
                          ),
                        ),
                      ),
                    const SizedBox(height: 14),
                    Text('Payment Method', style: AppTextStyles.h3),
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
