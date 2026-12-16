import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';
import '../../providers/cart_provider.dart';
import '../checkout/address_card.dart';
import '../common/custom_app_button.dart';
import 'profile_menu_item.dart';

/// Opens the customer Profile modal sheet directly from the Home header icon.
void showProfileSheet(BuildContext context) {
  showAppBottomSheet<void>(
    context,
    isScrollControlled: true,
    builder: (sheetContext) => _ProfileSheetContent(
      parentContext: context,
      sheetContext: sheetContext,
    ),
  );
}

class _ProfileSheetContent extends StatelessWidget {
  const _ProfileSheetContent({
    required this.parentContext,
    required this.sheetContext,
  });

  final BuildContext parentContext;
  final BuildContext sheetContext;

  void _showEditProfileSheet(CartProvider cart) {
    final nameCtrl = TextEditingController(text: cart.customerName);
    final phoneCtrl = TextEditingController(text: cart.customerPhone);
    final emailCtrl = TextEditingController(text: cart.customerEmail);

    showAppBottomSheet<void>(
      parentContext,
      isScrollControlled: true,
      builder: (editContext) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Edit Profile', style: AppTextStyles.h2),
          const SizedBox(height: 14),
          TextField(
            controller: nameCtrl,
            decoration: const InputDecoration(labelText: 'Full Name'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: phoneCtrl,
            decoration: const InputDecoration(labelText: 'Mobile Number'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: emailCtrl,
            decoration: const InputDecoration(labelText: 'Email Address'),
          ),
          const SizedBox(height: 16),
          CustomAppButton(
            label: 'Save Changes',
            onPressed: () {
              cart.updateProfile(
                name: nameCtrl.text,
                phone: phoneCtrl.text,
                email: emailCtrl.text,
              );
              Navigator.pop(editContext);
            },
          ),
        ],
      ),
    ).whenComplete(() {
      nameCtrl.dispose();
      phoneCtrl.dispose();
      emailCtrl.dispose();
    });
  }

  void _showSupportDialog() {
    showDialog<void>(
      context: parentContext,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Help & Support'),
        content: const Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Need help with an order from ${RestaurantProfile.name}?'),
            SizedBox(height: 12),
            Text('Phone: ${RestaurantProfile.supportPhone}'),
            SizedBox(height: 4),
            Text('Email: ${RestaurantProfile.supportEmail}'),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  void _showAboutRestaurantDialog() {
    showDialog<void>(
      context: parentContext,
      builder: (dialogContext) => AlertDialog(
        title: const Text('About ${RestaurantProfile.name}'),
        content: const Text(RestaurantProfile.about),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  void _showLogoutDialog(CartProvider cart) {
    showDialog<void>(
      context: parentContext,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Logout'),
        content: const Text(
          'Are you sure you want to log out of your SpiceCraft Kitchen account?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              Navigator.pop(sheetContext);
              cart.logout();
            },
            child: const Text(
              'Logout',
              style: TextStyle(color: AppColors.nonVegRed),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final summary = context.select<CartProvider, _ProfileSummary>(
      (cart) => _ProfileSummary(
        name: cart.customerName,
        phone: cart.customerPhone,
        email: cart.customerEmail,
        orderCount: cart.orders.length,
        addressCount: cart.addresses.length,
      ),
    );

    final initials = summary.name
        .split(' ')
        .where((part) => part.isNotEmpty)
        .take(2)
        .map((part) => part[0].toUpperCase())
        .join();

    return ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.78,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('Profile', style: AppTextStyles.h2),
                ),
                IconButton(
                  onPressed: () => Navigator.pop(sheetContext),
                  icon: const Icon(Icons.close_rounded),
                  tooltip: 'Close',
                ),
              ],
            ),
            const SizedBox(height: 8),
            SurfaceCard(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 28,
                    backgroundColor: AppColors.primarySoft,
                    child: Text(
                      initials.isEmpty ? 'U' : initials,
                      style: AppTextStyles.h2.copyWith(
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          summary.name.trim().isEmpty
                              ? 'SpiceCraft Customer'
                              : summary.name,
                          style: AppTextStyles.h3,
                        ),
                        const SizedBox(height: 2),
                        Text(summary.phone, style: AppTextStyles.bodyMuted),
                        if (summary.email.trim().isNotEmpty)
                          Text(summary.email, style: AppTextStyles.caption),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () {
                      final cart = parentContext.read<CartProvider>();
                      Navigator.pop(sheetContext);
                      _showEditProfileSheet(cart);
                    },
                    icon: const Icon(
                      Icons.edit_outlined,
                      color: AppColors.primary,
                    ),
                    tooltip: 'Edit Profile',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            SurfaceCard(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  ProfileMenuItem(
                    icon: Icons.receipt_long_rounded,
                    title: 'My Orders',
                    subtitle: '${summary.orderCount} order(s) placed',
                    onTap: () {
                      Navigator.pop(sheetContext);
                      parentContext.push('/orders');
                    },
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.location_on_outlined,
                    title: 'Saved Addresses',
                    subtitle: '${summary.addressCount} saved address(es)',
                    onTap: () {
                      final cart = parentContext.read<CartProvider>();
                      Navigator.pop(sheetContext);
                      showAddressSelectionSheet(
                        parentContext,
                        title: 'Saved Addresses',
                        addresses: cart.addresses,
                        selectedAddressId: cart.selectedAddress.id,
                        onSelectAddress: cart.selectAddress,
                      );
                    },
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.support_agent_rounded,
                    title: 'Help & Support',
                    subtitle: 'Call or email customer care',
                    onTap: _showSupportDialog,
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.storefront_rounded,
                    title: 'About ${RestaurantProfile.name}',
                    subtitle: 'Our kitchen story & standards',
                    onTap: _showAboutRestaurantDialog,
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.logout_rounded,
                    title: 'Logout',
                    isDestructive: true,
                    onTap: () =>
                        _showLogoutDialog(parentContext.read<CartProvider>()),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileSummary {
  const _ProfileSummary({
    required this.name,
    required this.phone,
    required this.email,
    required this.orderCount,
    required this.addressCount,
  });

  final String name;
  final String phone;
  final String email;
  final int orderCount;
  final int addressCount;

  @override
  bool operator ==(Object other) {
    return other is _ProfileSummary &&
        other.name == name &&
        other.phone == phone &&
        other.email == email &&
        other.orderCount == orderCount &&
        other.addressCount == addressCount;
  }

  @override
  int get hashCode =>
      Object.hash(name, phone, email, orderCount, addressCount);
}
