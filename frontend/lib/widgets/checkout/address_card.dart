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

/// Opens a modal bottom sheet to add a new address or edit an existing one.
Future<void> showAddressEditorSheet(
  BuildContext context, {
  AddressModel? existing,
  required ValueChanged<AddressModel> onSave,
}) {
  return showAppBottomSheet<void>(
    context,
    isScrollControlled: true,
    builder: (sheetContext) => _AddressEditorSheetBody(
      existing: existing,
      onSave: (updated) {
        onSave(updated);
        Navigator.pop(sheetContext);
      },
    ),
  );
}

class _AddressEditorSheetBody extends StatefulWidget {
  const _AddressEditorSheetBody({
    this.existing,
    required this.onSave,
  });

  final AddressModel? existing;
  final ValueChanged<AddressModel> onSave;

  @override
  State<_AddressEditorSheetBody> createState() =>
      _AddressEditorSheetBodyState();
}

class _AddressEditorSheetBodyState extends State<_AddressEditorSheetBody> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _labelCtrl;
  late final TextEditingController _addrCtrl;
  late final TextEditingController _landmarkCtrl;

  @override
  void initState() {
    super.initState();
    _labelCtrl = TextEditingController(text: widget.existing?.label ?? 'Home');
    _addrCtrl =
        TextEditingController(text: widget.existing?.fullAddress ?? '');
    _landmarkCtrl =
        TextEditingController(text: widget.existing?.landmark ?? '');
  }

  @override
  void dispose() {
    _labelCtrl.dispose();
    _addrCtrl.dispose();
    _landmarkCtrl.dispose();
    super.dispose();
  }

  void _handleSave() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final updated = AddressModel(
      id: widget.existing?.id ??
          'addr_${DateTime.now().millisecondsSinceEpoch}',
      label: _labelCtrl.text.trim().isEmpty ? 'Home' : _labelCtrl.text.trim(),
      fullAddress: _addrCtrl.text.trim(),
      landmark: _landmarkCtrl.text.trim(),
      isDefault: widget.existing?.isDefault ?? false,
    );
    widget.onSave(updated);
  }

  @override
  Widget build(BuildContext context) {
    return Form(
      key: _formKey,
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.existing == null ? 'Add Delivery Address' : 'Edit Address',
              style: AppTextStyles.h2,
            ),
            const SizedBox(height: 14),
            TextFormField(
              key: const Key('address_sheet_label_field'),
              controller: _labelCtrl,
              decoration: const InputDecoration(
                labelText: 'Label (e.g. Home, Work)',
              ),
            ),
            const SizedBox(height: 12),
            TextFormField(
              key: const Key('address_sheet_full_field'),
              controller: _addrCtrl,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Full Address *',
                hintText: 'House/Flat No, Street, Area, City',
              ),
              validator: (value) => value == null || value.trim().isEmpty
                  ? 'Please enter your delivery address'
                  : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              key: const Key('address_sheet_landmark_field'),
              controller: _landmarkCtrl,
              decoration: const InputDecoration(
                labelText: 'Landmark (Optional)',
              ),
            ),
            const SizedBox(height: 16),
            CustomAppButton(
              key: const Key('address_sheet_save_button'),
              label: 'Save Address',
              onPressed: _handleSave,
            ),
          ],
        ),
      ),
    );
  }
}

/// Shared modal bottom sheet for selecting, adding, or editing saved delivery addresses.
Future<void> showAddressSelectionSheet(
  BuildContext context, {
  required String title,
  required List<AddressModel> addresses,
  required String selectedAddressId,
  required ValueChanged<String> onSelectAddress,
  ValueChanged<AddressModel>? onSaveAddress,
}) {
  return showAppBottomSheet<void>(
    context,
    builder: (sheetContext) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: AppTextStyles.h2),
        const SizedBox(height: 12),
        if (addresses.isEmpty) ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Text(
              'No saved addresses yet. Add your delivery address below or enter it at checkout.',
              style: AppTextStyles.bodyMuted,
            ),
          ),
          if (onSaveAddress != null) ...[
            const SizedBox(height: 12),
            CustomAppButton(
              key: const Key('home_sheet_add_address_button'),
              label: 'Add Address',
              icon: Icons.add_location_alt_outlined,
              onPressed: () {
                Navigator.pop(sheetContext);
                showAddressEditorSheet(context, onSave: onSaveAddress);
              },
            ),
          ],
        ] else ...[
          Flexible(
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: addresses
                    .map(
                      (address) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: AddressCard(
                          address: address,
                          isSelected: selectedAddressId == address.id,
                          onSelect: () {
                            onSelectAddress(address.id);
                            Navigator.pop(sheetContext);
                          },
                          onEdit: onSaveAddress == null
                              ? null
                              : () {
                                  Navigator.pop(sheetContext);
                                  showAddressEditorSheet(
                                    context,
                                    existing: address,
                                    onSave: onSaveAddress,
                                  );
                                },
                        ),
                      ),
                    )
                    .toList(growable: false),
              ),
            ),
          ),
          if (onSaveAddress != null) ...[
            const SizedBox(height: 6),
            CustomAppButton(
              key: const Key('home_sheet_add_new_address_button'),
              label: 'Add New Address',
              icon: Icons.add_rounded,
              isOutlined: true,
              onPressed: () {
                Navigator.pop(sheetContext);
                showAddressEditorSheet(context, onSave: onSaveAddress);
              },
            ),
          ],
        ],
      ],
    ),
  );
}
