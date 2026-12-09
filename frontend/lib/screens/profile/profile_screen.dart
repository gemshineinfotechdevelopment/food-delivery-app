import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';
import '../../providers/cart_provider.dart';
import '../../widgets/checkout/address_card.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/profile/profile_menu_item.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  void _showEditProfileSheet(BuildContext context, CartProvider cart) {
    final nameCtrl = TextEditingController(text: cart.customerName);
    final phoneCtrl = TextEditingController(text: cart.customerPhone);
    final emailCtrl = TextEditingController(text: cart.customerEmail);

    showAppBottomSheet<void>(
      context,
      isScrollControlled: true,
      builder: (sheetContext) => Column(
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
              Navigator.pop(sheetContext);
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

  void _showSupportDialog(BuildContext context) {
    showDialog<void>(
      context: context,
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

  void _showAboutRestaurantDialog(BuildContext context) {
    showDialog<void>(
      context: context,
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

  void _showLogoutDialog(BuildContext context) {
    showDialog<void>(
      context: context,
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
              showAppSnackBar(context, 'Logged out (Demo UI mode)');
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

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Profile')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(AppDimensions.lg),
        child: Column(
          children: [
            SurfaceCard(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 30,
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
                        Text(summary.name, style: AppTextStyles.h3),
                        const SizedBox(height: 2),
                        Text(summary.phone, style: AppTextStyles.bodyMuted),
                        Text(summary.email, style: AppTextStyles.caption),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => _showEditProfileSheet(
                      context,
                      context.read<CartProvider>(),
                    ),
                    icon: const Icon(
                      Icons.edit_outlined,
                      color: AppColors.primary,
                    ),
                    tooltip: 'Edit Profile',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SurfaceCard(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  ProfileMenuItem(
                    icon: Icons.receipt_long_rounded,
                    title: 'My Orders',
                    subtitle: '${summary.orderCount} order(s) placed',
                    onTap: () => context.push('/orders'),
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.location_on_outlined,
                    title: 'Saved Addresses',
                    subtitle: '${summary.addressCount} saved address(es)',
                    onTap: () {
                      final cart = context.read<CartProvider>();
                      showAddressSelectionSheet(
                        context,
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
                    onTap: () => _showSupportDialog(context),
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.storefront_rounded,
                    title: 'About ${RestaurantProfile.name}',
                    subtitle: 'Our kitchen story & standards',
                    onTap: () => _showAboutRestaurantDialog(context),
                  ),
                  const Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.logout_rounded,
                    title: 'Logout',
                    isDestructive: true,
                    onTap: () => _showLogoutDialog(context),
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
