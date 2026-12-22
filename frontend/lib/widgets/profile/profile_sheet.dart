import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';
import '../../providers/cart_provider.dart';
import '../../providers/theme_provider.dart';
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
    showAppBottomSheet<void>(
      parentContext,
      isScrollControlled: true,
      builder: (editContext) => _EditProfileSheetBody(
        cart: cart,
        onSaved: () => Navigator.pop(editContext),
      ),
    );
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
    Theme.of(context);
    final isDark = context.select<ThemeProvider, bool>(
      (theme) => theme.isDark,
    );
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
                Expanded(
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
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Appearance', style: AppTextStyles.title),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: _ThemeOptionCard(
                          key: const Key('profile_light_theme_option'),
                          label: 'Light Theme',
                          icon: Icons.light_mode_rounded,
                          isSelected: !isDark,
                          onTap: () =>
                              context.read<ThemeProvider>().setLightTheme(),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _ThemeOptionCard(
                          key: const Key('profile_dark_theme_option'),
                          label: 'Dark Theme',
                          icon: Icons.dark_mode_rounded,
                          isSelected: isDark,
                          onTap: () =>
                              context.read<ThemeProvider>().setDarkTheme(),
                        ),
                      ),
                    ],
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
                  Divider(height: 1, color: AppColors.divider),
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
                        onSaveAddress: cart.addOrUpdateAddress,
                      );
                    },
                  ),
                  Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.support_agent_rounded,
                    title: 'Help & Support',
                    subtitle: 'Call or email customer care',
                    onTap: _showSupportDialog,
                  ),
                  Divider(height: 1, color: AppColors.divider),
                  ProfileMenuItem(
                    icon: Icons.storefront_rounded,
                    title: 'About ${RestaurantProfile.name}',
                    subtitle: 'Our kitchen story & standards',
                    onTap: _showAboutRestaurantDialog,
                  ),
                  Divider(height: 1, color: AppColors.divider),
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

class _EditProfileSheetBody extends StatefulWidget {
  const _EditProfileSheetBody({
    required this.cart,
    required this.onSaved,
  });

  final CartProvider cart;
  final VoidCallback onSaved;

  @override
  State<_EditProfileSheetBody> createState() => _EditProfileSheetBodyState();
}

class _EditProfileSheetBodyState extends State<_EditProfileSheetBody> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _emailCtrl;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.cart.customerName);
    _phoneCtrl = TextEditingController(text: widget.cart.customerPhone);
    _emailCtrl = TextEditingController(text: widget.cart.customerEmail);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    super.dispose();
  }

  void _handleSave() {
    FocusScope.of(context).unfocus();
    widget.cart.updateProfile(
      name: _nameCtrl.text,
      phone: _phoneCtrl.text,
      email: _emailCtrl.text,
    );
    widget.onSaved();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Edit Profile', style: AppTextStyles.h2),
        const SizedBox(height: 14),
        TextField(
          controller: _nameCtrl,
          decoration: const InputDecoration(labelText: 'Full Name'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _phoneCtrl,
          decoration: const InputDecoration(labelText: 'Mobile Number'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _emailCtrl,
          decoration: const InputDecoration(labelText: 'Email Address'),
        ),
        const SizedBox(height: 16),
        CustomAppButton(
          label: 'Save Changes',
          onPressed: _handleSave,
        ),
      ],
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

class _ThemeOptionCard extends StatelessWidget {
  const _ThemeOptionCard({
    super.key,
    required this.label,
    required this.icon,
    required this.isSelected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.primarySoft : AppColors.background,
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          border: Border.all(
            color: isSelected ? AppColors.primary : AppColors.border,
            width: isSelected ? 1.5 : 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 18,
              color: isSelected ? AppColors.primary : AppColors.textMuted,
            ),
            const SizedBox(width: 8),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                  color: isSelected ? AppColors.primary : AppColors.textDark,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
