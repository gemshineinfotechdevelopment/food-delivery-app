/// Model representing a saved customer delivery address.
class AddressModel {
  const AddressModel({
    required this.id,
    required this.label,
    required this.fullAddress,
    required this.landmark,
    this.isDefault = false,
  });

  final String id;
  final String label;
  final String fullAddress;
  final String landmark;
  final bool isDefault;

  AddressModel copyWith({
    String? label,
    String? fullAddress,
    String? landmark,
    bool? isDefault,
  }) {
    return AddressModel(
      id: id,
      label: label ?? this.label,
      fullAddress: fullAddress ?? this.fullAddress,
      landmark: landmark ?? this.landmark,
      isDefault: isDefault ?? this.isDefault,
    );
  }
}
