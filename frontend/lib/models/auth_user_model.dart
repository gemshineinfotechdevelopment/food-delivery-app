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

/// Active OTP challenge synced with server timestamps for expiry, resend cooldown,
/// attempt count, and lockout enforcement.
class OtpChallenge {
  const OtpChallenge({
    required this.countryCode,
    required this.mobileDigits,
    required this.formattedPhone,
    required this.sentAt,
    required this.expiresAt,
    this.demoOtp,
    this.resendAvailableAt,
    this.attemptCount = 0,
    this.remainingAttemptsBeforeLock = 4,
    this.locked = false,
    this.lockedUntil,
    this.lockRemainingSeconds = 0,
    this.resendCooldownSeconds = 0,
    this.serverClockOffset = Duration.zero,
  });

  final String countryCode;
  final String mobileDigits;
  final String formattedPhone;
  final DateTime sentAt;
  final DateTime expiresAt;
  final String? demoOtp;
  final DateTime? resendAvailableAt;
  final int attemptCount;
  final int remainingAttemptsBeforeLock;
  final bool locked;
  final DateTime? lockedUntil;
  final int lockRemainingSeconds;
  final int resendCooldownSeconds;
  final Duration serverClockOffset;

  OtpChallenge copyWith({
    DateTime? sentAt,
    DateTime? expiresAt,
    String? demoOtp,
    bool clearDemoOtp = false,
    DateTime? resendAvailableAt,
    bool clearResendAvailableAt = false,
    int? attemptCount,
    int? remainingAttemptsBeforeLock,
    bool? locked,
    DateTime? lockedUntil,
    bool clearLockedUntil = false,
    int? lockRemainingSeconds,
    int? resendCooldownSeconds,
    Duration? serverClockOffset,
  }) {
    return OtpChallenge(
      countryCode: countryCode,
      mobileDigits: mobileDigits,
      formattedPhone: formattedPhone,
      sentAt: sentAt ?? this.sentAt,
      expiresAt: expiresAt ?? this.expiresAt,
      demoOtp: clearDemoOtp ? null : (demoOtp ?? this.demoOtp),
      resendAvailableAt: clearResendAvailableAt
          ? null
          : (resendAvailableAt ?? this.resendAvailableAt),
      attemptCount: attemptCount ?? this.attemptCount,
      remainingAttemptsBeforeLock:
          remainingAttemptsBeforeLock ?? this.remainingAttemptsBeforeLock,
      locked: locked ?? this.locked,
      lockedUntil:
          clearLockedUntil ? null : (lockedUntil ?? this.lockedUntil),
      lockRemainingSeconds: lockRemainingSeconds ?? this.lockRemainingSeconds,
      resendCooldownSeconds:
          resendCooldownSeconds ?? this.resendCooldownSeconds,
      serverClockOffset: serverClockOffset ?? this.serverClockOffset,
    );
  }
}
