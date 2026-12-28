import 'dart:math';

import 'package:dio/dio.dart';

import '../models/auth_user_model.dart';
import 'api_service.dart';
import 'session_store.dart';

class AuthException implements Exception {
  const AuthException(
    this.message, {
    this.updatedChallenge,
  });

  final String message;
  final OtpChallenge? updatedChallenge;

  @override
  String toString() => message;
}

class _OfflineOtpRecord {
  _OfflineOtpRecord({
    this.otpExpiresAt,
  });

  String activeOtp = '123456';
  bool hasSentBefore = false;
  int attemptCount = 0;
  DateTime? lockedUntil;
  DateTime? otpExpiresAt;
  DateTime? lastSentAt;
}

/// Mobile OTP Authentication Service integrating with backend OTP generation,
/// 2-minute expiry, 30-second resend cooldown, attempt limits, and Supabase login.
class AuthService {
  AuthService({
    DateTime Function()? nowProvider,
    this.sessionStore,
    this.otpValidityDuration = defaultOtpExpiryDuration,
    this.allowOfflineFallback = false,
    this.otpGenerator,
  }) : _nowProvider = nowProvider ?? DateTime.now;

  static const String defaultCountryCode = '+91';
  static const Duration defaultOtpExpiryDuration = Duration(minutes: 2);
  static const Duration shortLockDuration = Duration(minutes: 5);
  static const Duration longLockDuration = Duration(hours: 1);
  static const Duration resendCooldownDuration = Duration(seconds: 30);
  static const String _pendingPhoneCookieKey = 'sc_pending_otp_phone';

  final DateTime Function() _nowProvider;
  final SessionStore? sessionStore;
  final Duration otpValidityDuration;
  final bool allowOfflineFallback;
  final String Function({String? previousOtp})? otpGenerator;
  final Random _random = Random.secure();

  // Offline fallback state preserved in-memory only for isolated widget tests
  final Map<String, _OfflineOtpRecord> _offlineRecords = {};

  String _nextShuffledOtp({String? previousOtp}) {
    if (otpGenerator != null) {
      return otpGenerator!(previousOtp: previousOtp);
    }
    String code;
    do {
      code = '${100000 + _random.nextInt(900000)}';
    } while (previousOtp != null && code == previousOtp);
    return code;
  }

  DateTime get now => _nowProvider();

  /// Strips non-digit characters and leading +91 if a 12-digit number is supplied.
  String extractDigits(String rawPhone) {
    final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
    if (digits.length == 12 && digits.startsWith('91')) {
      return digits.substring(2);
    }
    return digits;
  }

  /// Validates a 10-digit Indian mobile number (must start with 6–9) before sending OTP.
  String? validateMobile(String? rawPhone) {
    final digits = extractDigits(rawPhone ?? '');
    if (digits.length != 10) {
      return 'Please enter a valid 10-digit mobile number';
    }
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(digits)) {
      return 'Please enter a valid mobile number';
    }
    return null;
  }

  String formatIndianPhone(String rawPhone) {
    final digits = extractDigits(rawPhone);
    if (digits.length != 10) return rawPhone.trim();
    return '$defaultCountryCode ${digits.substring(0, 5)} ${digits.substring(5)}';
  }

  static String formatCountdown(int remainingSeconds) {
    final clamped = remainingSeconds < 0 ? 0 : remainingSeconds;
    final display = clamped >= 3600 ? 3599 : clamped;
    final mins = (display ~/ 60).toString().padLeft(2, '0');
    final secs = (display % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  static String buildLockMessage(int remainingSeconds) {
    return 'Too many incorrect attempts. Try again in ${formatCountdown(remainingSeconds)} minutes.';
  }

  void _savePendingPhone(String digits) {
    sessionStore?.write(_pendingPhoneCookieKey, digits);
  }

  void clearPendingPhone() {
    sessionStore?.remove(_pendingPhoneCookieKey);
  }

  String? readPendingPhone() {
    final raw = sessionStore?.read(_pendingPhoneCookieKey);
    if (raw == null || validateMobile(raw) != null) return null;
    return extractDigits(raw);
  }

  /// On app reopen, queries the backend for any active lock / OTP attempt state
  /// for the previously submitted mobile number without creating a new OTP.
  Future<OtpChallenge?> restorePendingOtpChallenge() async {
    final digits = readPendingPhone();
    if (digits == null) return null;

    try {
      final data = await ApiService.fetchOtpStatus(digits);
      if (data['phoneKey'] == null) return null;
      final challenge = _challengeFromServerJson(digits, data);
      if (!isLocked(challenge) &&
          challenge.attemptCount == 0 &&
          !isOtpActive(challenge) &&
          remainingResendSeconds(challenge) == 0) {
        return null;
      }
      return challenge;
    } on DioException catch (e) {
      if (allowOfflineFallback && _canFallbackOnNetworkOrTestHttp(e)) {
        final rec = _offlineRecords[digits];
        if (rec == null) return null;
        return _challengeFromOfflineRecord(digits, rec);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  bool isOtpActive(OtpChallenge challenge) {
    return remainingValidity(challenge) > Duration.zero;
  }

  /// Requests an OTP from the backend, preserving active attempt count, resend
  /// cooldown, and lockouts.
  Future<OtpChallenge> sendDemoOtp(String rawPhone) async {
    final validationError = validateMobile(rawPhone);
    if (validationError != null) {
      throw AuthException(validationError);
    }

    final digits = extractDigits(rawPhone);
    _savePendingPhone(digits);

    try {
      final data = await ApiService.sendServerOtp(digits, resend: false);
      return _challengeFromServerJson(digits, data);
    } on AuthRejectedException catch (e) {
      if (e.locked) {
        return _challengeFromRejection(digits, null, e);
      }
      if (e.resendCooldownSeconds > 0 || e.resendAvailableAt != null) {
        throw AuthException(
          e.message,
          updatedChallenge: _challengeFromRejection(digits, null, e),
        );
      }
      throw AuthException(e.message);
    } on DioException catch (e) {
      if (allowOfflineFallback && _canFallbackOnNetworkOrTestHttp(e)) {
        return _sendOfflineOtp(digits, resend: false);
      }
      throw const AuthException(
        'Unable to reach server. Please ensure the backend is running.',
      );
    }
  }

  /// Requests a new OTP from the backend after the 30-second cooldown, immediately
  /// invalidating the previous OTP and starting a fresh 2-minute expiry window.
  Future<OtpChallenge> resendDemoOtp(OtpChallenge previous) async {
    final resendWait = remainingResendSeconds(previous);
    if (resendWait > 0) {
      throw AuthException(
        'Please wait ${resendWait}s before requesting another OTP.',
        updatedChallenge: previous.copyWith(resendCooldownSeconds: resendWait),
      );
    }

    try {
      final data = await ApiService.sendServerOtp(
        previous.mobileDigits,
        resend: true,
      );
      return _challengeFromServerJson(previous.mobileDigits, data);
    } on AuthRejectedException catch (e) {
      throw AuthException(
        e.message,
        updatedChallenge: _challengeFromRejection(
          previous.mobileDigits,
          previous,
          e,
        ),
      );
    } on DioException catch (e) {
      if (allowOfflineFallback && _canFallbackOnNetworkOrTestHttp(e)) {
        return _sendOfflineOtp(previous.mobileDigits, resend: true);
      }
      throw const AuthException(
        'Unable to reach server. Please ensure the backend is running.',
      );
    }
  }

  DateTime serverNowFor(OtpChallenge challenge) {
    return now.add(challenge.serverClockOffset);
  }

  bool isOtpExpired(OtpChallenge challenge) {
    return !serverNowFor(challenge).isBefore(challenge.expiresAt);
  }

  Duration remainingValidity(OtpChallenge challenge) {
    final diff = challenge.expiresAt.difference(serverNowFor(challenge));
    return diff.isNegative ? Duration.zero : diff;
  }

  int remainingResendSeconds(OtpChallenge challenge) {
    final availableAt = challenge.resendAvailableAt;
    if (availableAt == null) return 0;
    final diffMs = availableAt.difference(serverNowFor(challenge)).inMilliseconds;
    if (diffMs <= 0) return 0;
    return (diffMs / 1000).ceil();
  }

  bool isLocked(OtpChallenge challenge) {
    return remainingLockSeconds(challenge) > 0;
  }

  int remainingLockSeconds(OtpChallenge challenge) {
    final lockedUntil = challenge.lockedUntil;
    if (lockedUntil == null) return 0;
    final diffMs = lockedUntil.difference(serverNowFor(challenge)).inMilliseconds;
    if (diffMs <= 0) return 0;
    return (diffMs / 1000).ceil();
  }

  /// Submits the 6-digit OTP to the backend, which acts as final authority for
  /// expiry, hashed OTP matching, attempt limits, and lockouts.
  Future<CustomerUserModel> verifyOtpAndLogin({
    required OtpChallenge challenge,
    required String enteredOtp,
  }) async {
    if (isLocked(challenge)) {
      final secs = remainingLockSeconds(challenge);
      throw AuthException(
        buildLockMessage(secs),
        updatedChallenge: challenge.copyWith(
          locked: true,
          lockRemainingSeconds: secs,
        ),
      );
    }

    final cleanedOtp = enteredOtp.replaceAll(RegExp(r'\D'), '');
    if (cleanedOtp.length != 6) {
      throw const AuthException('Please enter the 6-digit OTP.');
    }

    if (isOtpExpired(challenge)) {
      throw AuthException(
        'OTP has expired. Please resend OTP.',
        updatedChallenge: challenge,
      );
    }

    try {
      final user = await ApiService.verifyServerOtp(
        phone: challenge.mobileDigits,
        otp: cleanedOtp,
      );
      clearPendingPhone();
      return user;
    } on AuthRejectedException catch (e) {
      throw AuthException(
        e.message,
        updatedChallenge: _challengeFromRejection(
          challenge.mobileDigits,
          challenge,
          e,
        ),
      );
    } on DioException catch (e) {
      if (allowOfflineFallback && _canFallbackOnNetworkOrTestHttp(e)) {
        return _verifyOfflineOtp(challenge: challenge, enteredOtp: cleanedOtp);
      }
      throw const AuthException(
        'Unable to reach server. Please ensure the backend is running.',
      );
    } catch (e) {
      if (e is AuthException) rethrow;
      throw const AuthException('Authentication failed. Please try again.');
    }
  }

  OtpChallenge _challengeFromServerJson(
    String digits,
    Map<String, dynamic> data,
  ) {
    final localNow = now;
    final rawServerTime = data['serverTime']?.toString();
    final serverTime =
        rawServerTime != null ? DateTime.tryParse(rawServerTime)?.toLocal() : null;
    final offset =
        serverTime != null ? serverTime.difference(localNow) : Duration.zero;
    final effectiveNow = serverTime ?? localNow;

    final rawExpires = data['otpExpiresAt']?.toString();
    final parsedExpires =
        rawExpires != null ? DateTime.tryParse(rawExpires)?.toLocal() : null;
    final expiresAt = parsedExpires ?? effectiveNow.add(otpValidityDuration);

    final rawResendAt = data['resendAvailableAt']?.toString();
    final cooldownSecs = (data['resendCooldownSeconds'] as num?)?.toInt() ?? 0;
    final parsedResendAt =
        rawResendAt != null
            ? DateTime.tryParse(rawResendAt)?.toLocal()
            : (cooldownSecs > 0
                ? effectiveNow.add(Duration(seconds: cooldownSecs))
                : null);

    final rawLockedUntil = data['lockedUntil']?.toString();
    final parsedLockedUntil =
        rawLockedUntil != null ? DateTime.tryParse(rawLockedUntil)?.toLocal() : null;
    final lockSecs = (data['lockRemainingSeconds'] as num?)?.toInt() ?? 0;

    return OtpChallenge(
      countryCode: defaultCountryCode,
      mobileDigits: digits,
      formattedPhone:
          (data['formattedPhone'] ?? formatIndianPhone(digits)).toString(),
      demoOtp: data['demoOtp']?.toString(),
      sentAt: effectiveNow,
      expiresAt: expiresAt,
      resendAvailableAt: parsedResendAt,
      attemptCount: (data['attemptCount'] as num?)?.toInt() ?? 0,
      remainingAttemptsBeforeLock:
          (data['remainingAttemptsBeforeLock'] as num?)?.toInt() ?? 4,
      locked: data['locked'] == true || lockSecs > 0,
      lockedUntil: parsedLockedUntil,
      lockRemainingSeconds: lockSecs,
      resendCooldownSeconds: cooldownSecs,
      serverClockOffset: offset,
    );
  }

  OtpChallenge _challengeFromRejection(
    String digits,
    OtpChallenge? previous,
    AuthRejectedException e,
  ) {
    final localNow = now;
    final serverTime = e.serverTime?.toLocal();
    final offset =
        serverTime != null
            ? serverTime.difference(localNow)
            : (previous?.serverClockOffset ?? Duration.zero);
    final effectiveNow = serverTime ?? localNow.add(offset);
    final lockedUntil =
        e.lockedUntil?.toLocal() ??
        (e.locked && e.lockRemainingSeconds > 0
            ? effectiveNow.add(Duration(seconds: e.lockRemainingSeconds))
            : null);

    final resendAvailableAt =
        e.resendAvailableAt?.toLocal() ??
        (e.resendCooldownSeconds > 0
            ? effectiveNow.add(Duration(seconds: e.resendCooldownSeconds))
            : previous?.resendAvailableAt);

    final base =
        previous ??
        OtpChallenge(
          countryCode: defaultCountryCode,
          mobileDigits: digits,
          formattedPhone: formatIndianPhone(digits),
          sentAt: effectiveNow,
          expiresAt: effectiveNow.add(otpValidityDuration),
        );

    return base.copyWith(
      attemptCount: e.attemptCount,
      remainingAttemptsBeforeLock: e.remainingAttemptsBeforeLock,
      locked: e.locked,
      lockedUntil: lockedUntil,
      clearLockedUntil: !e.locked,
      lockRemainingSeconds: e.lockRemainingSeconds,
      resendAvailableAt: resendAvailableAt,
      resendCooldownSeconds: e.resendCooldownSeconds,
      expiresAt: e.expired ? effectiveNow : base.expiresAt,
      serverClockOffset: offset,
    );
  }

  OtpChallenge _sendOfflineOtp(String digits, {required bool resend}) {
    final currentNow = now;
    final rec = _offlineRecords.putIfAbsent(digits, () => _OfflineOtpRecord());

    if (rec.lockedUntil != null && rec.lockedUntil!.isAfter(currentNow)) {
      final lockSecs =
          (rec.lockedUntil!.difference(currentNow).inMilliseconds / 1000).ceil();
      final lockedChallenge = _challengeFromOfflineRecord(digits, rec);
      if (resend) {
        throw AuthException(
          buildLockMessage(lockSecs),
          updatedChallenge: lockedChallenge,
        );
      }
      return lockedChallenge;
    }

    if (resend && rec.lastSentAt != null) {
      final elapsed = currentNow.difference(rec.lastSentAt!);
      if (elapsed < resendCooldownDuration) {
        final wait = (resendCooldownDuration - elapsed).inSeconds.clamp(1, 30);
        throw AuthException(
          'Please wait ${wait}s before requesting another OTP.',
          updatedChallenge: _challengeFromOfflineRecord(digits, rec),
        );
      }
    }

    if (resend || !rec.hasSentBefore) {
      rec.activeOtp = (!resend && otpGenerator == null)
          ? '123456'
          : _nextShuffledOtp(previousOtp: rec.hasSentBefore ? rec.activeOtp : null);
      rec.hasSentBefore = true;
    }
    rec.otpExpiresAt = currentNow.add(otpValidityDuration);
    rec.lastSentAt = currentNow;
    rec.lockedUntil = null;
    return _challengeFromOfflineRecord(digits, rec);
  }

  Future<CustomerUserModel> _verifyOfflineOtp({
    required OtpChallenge challenge,
    required String enteredOtp,
  }) async {
    final currentNow = now;
    final rec = _offlineRecords.putIfAbsent(
      challenge.mobileDigits,
      () => _OfflineOtpRecord(otpExpiresAt: challenge.expiresAt),
    );

    if (rec.lockedUntil != null && rec.lockedUntil!.isAfter(currentNow)) {
      final lockSecs =
          (rec.lockedUntil!.difference(currentNow).inMilliseconds / 1000).ceil();
      throw AuthException(
        buildLockMessage(lockSecs),
        updatedChallenge: _challengeFromOfflineRecord(challenge.mobileDigits, rec),
      );
    }

    final exp = rec.otpExpiresAt ?? challenge.expiresAt;
    if (!currentNow.isBefore(exp)) {
      throw AuthException(
        'OTP has expired. Please resend OTP.',
        updatedChallenge: challenge.copyWith(expiresAt: currentNow),
      );
    }

    if (enteredOtp != rec.activeOtp) {
      rec.attemptCount += 1;
      if (rec.attemptCount == 4) {
        rec.lockedUntil = currentNow.add(shortLockDuration);
      } else if (rec.attemptCount >= 5) {
        rec.lockedUntil = currentNow.add(longLockDuration);
      }
      final updated = _challengeFromOfflineRecord(challenge.mobileDigits, rec);
      if (updated.locked) {
        throw AuthException(
          buildLockMessage(updated.lockRemainingSeconds),
          updatedChallenge: updated,
        );
      }
      throw AuthException(
        'Incorrect OTP. Please try again.',
        updatedChallenge: updated,
      );
    }

    rec.attemptCount = 0;
    rec.lockedUntil = null;
    rec.otpExpiresAt = null;
    clearPendingPhone();
    return CustomerUserModel(
      id: 'CUST-${challenge.mobileDigits}',
      phoneKey: challenge.mobileDigits,
      phone: challenge.formattedPhone,
      name: '',
      email: '',
      isNewUser: false,
    );
  }

  OtpChallenge _challengeFromOfflineRecord(String digits, _OfflineOtpRecord rec) {
    final currentNow = now;
    final isLockedNow =
        rec.lockedUntil != null && rec.lockedUntil!.isAfter(currentNow);
    final lockSecs =
        isLockedNow
            ? (rec.lockedUntil!.difference(currentNow).inMilliseconds / 1000)
                .ceil()
            : 0;
    final resendAt = rec.lastSentAt?.add(resendCooldownDuration);
    final resendCooldownSecs =
        resendAt != null && resendAt.isAfter(currentNow)
            ? (resendAt.difference(currentNow).inMilliseconds / 1000).ceil()
            : 0;
    return OtpChallenge(
      countryCode: defaultCountryCode,
      mobileDigits: digits,
      formattedPhone: formatIndianPhone(digits),
      demoOtp: rec.activeOtp,
      sentAt: rec.lastSentAt ?? currentNow,
      expiresAt: rec.otpExpiresAt ?? currentNow.add(otpValidityDuration),
      resendAvailableAt: resendAt,
      attemptCount: rec.attemptCount,
      remainingAttemptsBeforeLock:
          rec.attemptCount >= 4 ? 0 : (4 - rec.attemptCount),
      locked: isLockedNow,
      lockedUntil: isLockedNow ? rec.lockedUntil : null,
      lockRemainingSeconds: lockSecs,
      resendCooldownSeconds: resendCooldownSecs,
    );
  }

  static bool _canFallbackOnNetworkOrTestHttp(DioException e) {
    // Fallback when running isolated tests without a live HTTP server/mock adapter.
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
