import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/address_model.dart';
import '../common/custom_app_button.dart';

/// Selectable delivery address card used in Checkout and Saved Addresses sheet.
class AddressCard extends StatelessWidget {
  const AddressCard({
    super.key,
    required this.address,
    required this.isSelected,
    required this.onSelect,
    this.onEdit,
  });

  final AddressModel address;
  final bool isSelected;
  final VoidCallback onSelect;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onSelect,
      borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.primarySoft : AppColors.secondary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(
            color: isSelected ? AppColors.primary : AppColors.border,
            width: isSelected ? 1.5 : 1,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              address.label.toLowerCase() == 'work'
                  ? Icons.work_outline_rounded
                  : Icons.home_outlined,
              color: isSelected ? AppColors.primary : AppColors.textMuted,
              size: 22,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(address.label, style: AppTextStyles.title),
                      if (address.isDefault) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.successSoft,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: const Text(
                            'DEFAULT',
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.success,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(address.fullAddress, style: AppTextStyles.body),
                  if (address.landmark.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(address.landmark, style: AppTextStyles.caption),
                  ],
                ],
              ),
            ),
            if (onEdit != null)
              IconButton(
                onPressed: onEdit,
                icon: const Icon(
                  Icons.edit_outlined,
                  size: 18,
                  color: AppColors.primary,
                ),
                tooltip: 'Edit address',
              )
            else
              Icon(
                isSelected
                    ? Icons.radio_button_checked_rounded
                    : Icons.radio_button_off_rounded,
                color: isSelected ? AppColors.primary : AppColors.textMuted,
              ),
          ],
        ),
      ),
    );
  }
}

/// Shared modal bottom sheet for selecting a saved delivery address.
Future<void> showAddressSelectionSheet(
  BuildContext context, {
  required String title,
  required List<AddressModel> addresses,
  required String selectedAddressId,
  required ValueChanged<String> onSelectAddress,
}) {
  return showAppBottomSheet<void>(
    context,
    builder: (sheetContext) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: AppTextStyles.h2),
        const SizedBox(height: 12),
        if (addresses.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: Text(
              'No saved addresses yet. Enter your delivery address at checkout.',
              style: AppTextStyles.bodyMuted,
            ),
          )
        else
          ...addresses.map(
          (address) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: AddressCard(
              address: address,
              isSelected: selectedAddressId == address.id,
              onSelect: () {
                onSelectAddress(address.id);
                Navigator.pop(sheetContext);
              },
            ),
          ),
        ),
      ],
    ),
  );
}
