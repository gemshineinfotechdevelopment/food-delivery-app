import 'package:dio/dio.dart';

import '../models/auth_user_model.dart';
import 'api_service.dart';

class AuthException implements Exception {
  const AuthException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Development-only Demo OTP & Mobile Authentication service.
///
/// NOTE: Uses fixed demo OTP (123456) and should NOT be used in production.
class AuthService {
  AuthService({
    DateTime Function()? nowProvider,
    this.otpValidityDuration = defaultOtpExpiryDuration,
    this.allowOfflineFallback = false,
  }) : _nowProvider = nowProvider ?? DateTime.now;

  static const String defaultCountryCode = '+91';
  static const String demoOtp = '123456';
  static const Duration defaultOtpExpiryDuration = Duration(minutes: 2);

  final DateTime Function() _nowProvider;
  final Duration otpValidityDuration;
  final bool allowOfflineFallback;

  DateTime get now => _nowProvider();

  /// Strips non-digit characters and strips leading +91 if a 12-digit number is supplied.
  String extractDigits(String rawPhone) {
    final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
    if (digits.length == 12 && digits.startsWith('91')) {
      return digits.substring(2);
    }
    return digits;
  }

  /// Validates a 10-digit Indian mobile number before issuing a demo OTP.
  String? validateMobile(String? rawPhone) {
    final digits = extractDigits(rawPhone ?? '');
    if (digits.length != 10 || digits == '0000000000') {
      return 'Please enter a valid 10-digit mobile number';
    }
    return null;
  }

  String formatIndianPhone(String rawPhone) {
    final digits = extractDigits(rawPhone);
    if (digits.length != 10) return rawPhone.trim();
    return '$defaultCountryCode ${digits.substring(0, 5)} ${digits.substring(5)}';
  }

  /// Creates a new demo OTP challenge (fixed 123456, expires in 2 minutes).
  OtpChallenge sendDemoOtp(String rawPhone) {
    final validationError = validateMobile(rawPhone);
    if (validationError != null) {
      throw AuthException(validationError);
    }

    final digits = extractDigits(rawPhone);
    final issuedAt = now;
    return OtpChallenge(
      countryCode: defaultCountryCode,
      mobileDigits: digits,
      formattedPhone: formatIndianPhone(digits),
      demoOtp: demoOtp,
      sentAt: issuedAt,
      expiresAt: issuedAt.add(otpValidityDuration),
    );
  }

  /// Re-issues a fresh 2-minute window for the same mobile number.
  OtpChallenge resendDemoOtp(OtpChallenge previous) {
    return sendDemoOtp(previous.mobileDigits);
  }

  bool isOtpExpired(OtpChallenge challenge) {
    return !now.isBefore(challenge.expiresAt);
  }

  Duration remainingValidity(OtpChallenge challenge) {
    final diff = challenge.expiresAt.difference(now);
    return diff.isNegative ? Duration.zero : diff;
  }

  /// Verifies the 6-digit demo OTP, enforces 2-minute expiry, and creates or
  /// logs in the verified customer account in Supabase PostgreSQL.
  Future<CustomerUserModel> verifyOtpAndLogin({
    required OtpChallenge challenge,
    required String enteredOtp,
  }) async {
    final cleanedOtp = enteredOtp.replaceAll(RegExp(r'\D'), '');
    if (cleanedOtp.length != 6) {
      throw const AuthException('Please enter the 6-digit OTP.');
    }

    if (isOtpExpired(challenge)) {
      throw const AuthException('OTP has expired. Please resend OTP.');
    }

    if (cleanedOtp != challenge.demoOtp) {
      throw const AuthException('Invalid OTP. Please try again.');
    }

    try {
      return await ApiService.authenticateCustomerWithPhone(
        challenge.mobileDigits,
      );
    } on AuthRejectedException catch (e) {
      throw AuthException(e.message);
    } on DioException catch (e) {
      if (allowOfflineFallback && _canFallbackOnNetworkOrTestHttp(e)) {
        return CustomerUserModel(
          id: 'CUST-${challenge.mobileDigits}',
          phoneKey: challenge.mobileDigits,
          phone: challenge.formattedPhone,
          name: '',
          email: '',
          isNewUser: false,
        );
      }
      throw const AuthException(
        'Unable to reach server. Please ensure the backend is running.',
      );
    } catch (e) {
      if (e is AuthException) rethrow;
      throw const AuthException('Authentication failed. Please try again.');
    }
  }

  static bool _canFallbackOnNetworkOrTestHttp(DioException e) {
    // Flutter's TestWidgetsFlutterBinding HttpClient returns HTTP 400 with empty
    // non-JSON body when no live server or mock adapter is attached.
    if (e.type == DioExceptionType.badResponse &&
        e.response?.statusCode == 400 &&
        e.response?.data is! Map) {
      return true;
    }
    return e.type == DioExceptionType.connectionError ||
        e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout ||
        e.type == DioExceptionType.unknown;
  }
}
