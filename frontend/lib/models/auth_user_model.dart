/// Verified customer profile returned from the Supabase-backed backend.
class CustomerUserModel {
  const CustomerUserModel({
    required this.id,
    required this.phoneKey,
    required this.phone,
    required this.name,
    required this.email,
    required this.isNewUser,
  });

  final String id;
  final String phoneKey;
  final String phone;
  final String name;
  final String email;
  final bool isNewUser;

  factory CustomerUserModel.fromJson(
    Map<String, dynamic> json, {
    bool isNewUser = false,
  }) {
    return CustomerUserModel(
      id: (json['id'] ?? '').toString(),
      phoneKey: (json['phoneKey'] ?? json['phone_key'] ?? '').toString(),
      phone: (json['phone'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      isNewUser: json['isNewUser'] == true || isNewUser,
    );
  }
}

/// Active demo OTP challenge with a 2-minute expiration window.
class OtpChallenge {
  const OtpChallenge({
    required this.countryCode,
    required this.mobileDigits,
    required this.formattedPhone,
    required this.demoOtp,
    required this.sentAt,
    required this.expiresAt,
  });

  final String countryCode;
  final String mobileDigits;
  final String formattedPhone;
  final String demoOtp;
  final DateTime sentAt;
  final DateTime expiresAt;
}
