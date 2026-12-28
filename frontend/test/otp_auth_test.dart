import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/services/auth_service.dart';
import 'package:food_delivery_app/services/session_store.dart';

class _FakeServerOtpState {
  String? activeOtp;
  int attemptCount = 0;
  DateTime? lockedUntil;
  DateTime? otpExpiresAt;
  DateTime? lastSentAt;
}

class _FakeCustomerAuthAdapter implements HttpClientAdapter {
  _FakeCustomerAuthAdapter({DateTime Function()? nowProvider})
    : _nowProvider = nowProvider ?? DateTime.now;

  final DateTime Function() _nowProvider;
  final List<String> postedPhones = [];
  final Map<String, Map<String, dynamic>> usersByPhone = {};
  final Map<String, _FakeServerOtpState> otpStates = {};
  int _otpCounter = 0;

  static const List<String> _generatedSequence = [
    '381920',
    '749205',
    '615384',
    '902471',
  ];

  String _nextOtp() {
    final code = _generatedSequence[_otpCounter % _generatedSequence.length];
    _otpCounter += 1;
    return code;
  }

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final now = _nowProvider();

    if (options.path.contains('/api/auth/send-otp')) {
      final rawPhone =
          options.method == 'GET'
              ? (options.queryParameters['phone'] ?? '').toString()
              : ((options.data as Map?)?['phone'] ?? '').toString();
      final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
      final resend =
          options.method == 'POST' && (options.data as Map?)?['resend'] == true;
      final state = otpStates.putIfAbsent(digits, () => _FakeServerOtpState());

      final isLocked =
          state.lockedUntil != null && state.lockedUntil!.isAfter(now);
      final lockSecs =
          isLocked
              ? (state.lockedUntil!.difference(now).inMilliseconds / 1000)
                  .ceil()
              : 0;
      final resendAvailableAt =
          state.lastSentAt?.add(const Duration(seconds: 30));
      final resendCooldownSecs =
          resendAvailableAt != null && resendAvailableAt.isAfter(now)
              ? (resendAvailableAt.difference(now).inMilliseconds / 1000)
                  .ceil()
              : 0;

      if (options.method == 'GET') {
        return ResponseBody.fromString(
          jsonEncode({
            'phoneKey': digits,
            'formattedPhone': '+91 ${digits.substring(0, 5)} ${digits.substring(5)}',
            'otpExpiresAt': state.otpExpiresAt?.toIso8601String(),
            'resendAvailableAt': resendAvailableAt?.toIso8601String(),
            'resendCooldownSeconds': resendCooldownSecs,
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock':
                state.attemptCount >= 4 ? 0 : 4 - state.attemptCount,
            'locked': isLocked,
            'lockedUntil': state.lockedUntil?.toIso8601String(),
            'lockRemainingSeconds': lockSecs,
            'serverTime': now.toIso8601String(),
          }),
          200,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      if (isLocked) {
        return ResponseBody.fromString(
          jsonEncode({
            'sent': false,
            'phoneKey': digits,
            'formattedPhone': '+91 ${digits.substring(0, 5)} ${digits.substring(5)}',
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock': 0,
            'locked': true,
            'lockedUntil': state.lockedUntil!.toIso8601String(),
            'lockRemainingSeconds': lockSecs,
            'serverTime': now.toIso8601String(),
            'error': AuthService.buildLockMessage(lockSecs),
          }),
          429,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      // Resume unexpired OTP on non-resend submit without bypassing cooldown
      if (!resend &&
          state.activeOtp != null &&
          state.otpExpiresAt != null &&
          state.otpExpiresAt!.isAfter(now)) {
        return ResponseBody.fromString(
          jsonEncode({
            'sent': true,
            'phoneKey': digits,
            'formattedPhone': '+91 ${digits.substring(0, 5)} ${digits.substring(5)}',
            'otpExpiresAt': state.otpExpiresAt!.toIso8601String(),
            'resendAvailableAt': resendAvailableAt?.toIso8601String(),
            'resendCooldownSeconds': resendCooldownSecs,
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock':
                state.attemptCount >= 4 ? 0 : 4 - state.attemptCount,
            'locked': false,
            'lockedUntil': null,
            'lockRemainingSeconds': 0,
            'serverTime': now.toIso8601String(),
          }),
          200,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      if (resendCooldownSecs > 0) {
        return ResponseBody.fromString(
          jsonEncode({
            'sent': false,
            'phoneKey': digits,
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock':
                state.attemptCount >= 4 ? 0 : 4 - state.attemptCount,
            'locked': false,
            'lockRemainingSeconds': 0,
            'resendAvailableAt': resendAvailableAt!.toIso8601String(),
            'resendCooldownSeconds': resendCooldownSecs,
            'serverTime': now.toIso8601String(),
            'error': 'Please wait ${resendCooldownSecs}s before requesting another OTP.',
          }),
          429,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      // Generate brand-new OTP (immediately invalidates any previous OTP)
      state.activeOtp = _nextOtp();
      state.otpExpiresAt = now.add(const Duration(minutes: 2));
      state.lastSentAt = now;
      final nextResendAt = now.add(const Duration(seconds: 30));

      return ResponseBody.fromString(
        jsonEncode({
          'sent': true,
          'phoneKey': digits,
          'formattedPhone': '+91 ${digits.substring(0, 5)} ${digits.substring(5)}',
          'otpCreatedAt': now.toIso8601String(),
          'otpExpiresAt': state.otpExpiresAt!.toIso8601String(),
          'lastResendAt': now.toIso8601String(),
          'resendAvailableAt': nextResendAt.toIso8601String(),
          'resendCooldownSeconds': 30,
          'attemptCount': state.attemptCount,
          'remainingAttemptsBeforeLock':
              state.attemptCount >= 4 ? 0 : 4 - state.attemptCount,
          'locked': false,
          'lockedUntil': null,
          'lockRemainingSeconds': 0,
          'serverTime': now.toIso8601String(),
        }),
        200,
        headers: {
          Headers.contentTypeHeader: ['application/json'],
        },
      );
    }

    if (options.path.contains('/api/auth/verify-otp')) {
      final map = options.data is Map
          ? Map<String, dynamic>.from(options.data as Map)
          : <String, dynamic>{};
      final rawPhone = (map['phone'] ?? '').toString();
      final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
      final otp = (map['otp'] ?? '').toString();
      final state = otpStates.putIfAbsent(digits, () => _FakeServerOtpState());

      if (state.lockedUntil != null && state.lockedUntil!.isAfter(now)) {
        final lockSecs =
            (state.lockedUntil!.difference(now).inMilliseconds / 1000).ceil();
        return ResponseBody.fromString(
          jsonEncode({
            'authenticated': false,
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock': 0,
            'locked': true,
            'lockedUntil': state.lockedUntil!.toIso8601String(),
            'lockRemainingSeconds': lockSecs,
            'serverTime': now.toIso8601String(),
            'error': AuthService.buildLockMessage(lockSecs),
          }),
          429,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      if (state.otpExpiresAt == null || !state.otpExpiresAt!.isAfter(now)) {
        return ResponseBody.fromString(
          jsonEncode({
            'authenticated': false,
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock':
                state.attemptCount >= 4 ? 0 : 4 - state.attemptCount,
            'locked': false,
            'expired': true,
            'serverTime': now.toIso8601String(),
            'error': 'OTP has expired. Please resend OTP.',
          }),
          410,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      if (otp != state.activeOtp) {
        state.attemptCount += 1;
        if (state.attemptCount == 4) {
          state.lockedUntil = now.add(const Duration(minutes: 5));
        } else if (state.attemptCount >= 5) {
          state.lockedUntil = now.add(const Duration(hours: 1));
        }

        if (state.lockedUntil != null && state.lockedUntil!.isAfter(now)) {
          final lockSecs =
              (state.lockedUntil!.difference(now).inMilliseconds / 1000).ceil();
          return ResponseBody.fromString(
            jsonEncode({
              'authenticated': false,
              'attemptCount': state.attemptCount,
              'remainingAttemptsBeforeLock': 0,
              'locked': true,
              'lockedUntil': state.lockedUntil!.toIso8601String(),
              'lockRemainingSeconds': lockSecs,
              'serverTime': now.toIso8601String(),
              'error': AuthService.buildLockMessage(lockSecs),
            }),
            429,
            headers: {
              Headers.contentTypeHeader: ['application/json'],
            },
          );
        }

        return ResponseBody.fromString(
          jsonEncode({
            'authenticated': false,
            'attemptCount': state.attemptCount,
            'remainingAttemptsBeforeLock': 4 - state.attemptCount,
            'locked': false,
            'lockRemainingSeconds': 0,
            'serverTime': now.toIso8601String(),
            'error': 'Incorrect OTP. Please try again.',
          }),
          401,
          headers: {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
      }

      // Reset attempts and consume OTP on success
      state.attemptCount = 0;
      state.lockedUntil = null;
      state.otpExpiresAt = null;
      state.activeOtp = null;
      postedPhones.add(digits);

      final isNew = !usersByPhone.containsKey(digits);
      final user = usersByPhone.putIfAbsent(digits, () {
        return {
          'id': 'CUST-$digits',
          'phoneKey': digits,
          'phone': '+91 ${digits.substring(0, 5)} ${digits.substring(5)}',
          'name': 'Customer ${digits.substring(6)}',
          'email': '',
        };
      });

      return ResponseBody.fromString(
        jsonEncode({
          'authenticated': true,
          'isNewUser': isNew,
          'attemptCount': 0,
          'remainingAttemptsBeforeLock': 4,
          'locked': false,
          'user': user,
        }),
        200,
        headers: {
          Headers.contentTypeHeader: ['application/json'],
        },
      );
    }

    return ResponseBody.fromString(
      '{"products":[],"categories":[],"mealTimes":[],"activeMealTimes":[]}',
      200,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  tearDown(() {
    ApiService.setDioForTesting(null);
  });

  testWidgets(
    'OTP login validates mobile, enforces attempt limits, saves user, persists session, and requires OTP after logout',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final fixedNow = DateTime(2026, 12, 16, 12, 0);
      final adapter = _FakeCustomerAuthAdapter(nowProvider: () => fixedNow);
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'))
        ..httpClientAdapter = adapter;
      ApiService.setDioForTesting(dio);

      final store = InMemorySessionStore();

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => fixedNow,
        ),
      );
      await tester.pumpAndSettle();

      // Default +91 country code and validation before sending OTP
      expect(find.text('+91'), findsOneWidget);
      expect(find.text('Foodie'), findsOneWidget);
      expect(find.text('Good food,\ndelivered to you'), findsOneWidget);
      expect(find.text('Skip for now'), findsNothing);
      await tester.enterText(find.byKey(const Key('login_phone_field')), '1234');
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      expect(
        find.text('Please enter a valid 10-digit mobile number'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('otp_code_field')), findsNothing);

      // 10-digit numbers starting with 0-5 are rejected
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '5876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      expect(
        find.text('Please enter a valid mobile number'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('otp_code_field')), findsNothing);

      // Valid 10-digit mobile triggers server OTP (not exposed in UI) + 2m expiry & 30s resend timers
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();

      expect(
        find.text('Enter the 6-digit OTP sent to your mobile'),
        findsOneWidget,
      );
      expect(find.text('OTP expires in 02:00'), findsOneWidget);
      expect(find.text('Resend OTP in 00:30'), findsOneWidget);

      final issuedOtp = adapter.otpStates['9876543210']!.activeOtp!;

      // Incorrect OTP -> "Incorrect OTP. Please try again."
      await tester.enterText(find.byKey(const Key('otp_code_field')), '654321');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Incorrect OTP. Please try again.'), findsOneWidget);
      expect(adapter.postedPhones, isEmpty);

      // Change link switches back to mobile number entry on the same page
      await tester.tap(find.text('Change'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('login_phone_field')), findsOneWidget);

      // Resume OTP & verify with server-generated OTP (resets attempt count)
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), issuedOtp);
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(adapter.postedPhones, equals(['9876543210']));
      expect(adapter.otpStates['9876543210']?.attemptCount, equals(0));
      expect(find.text('Food Categories'), findsOneWidget);

      // Reopen app -> session stays logged in without requiring OTP
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => fixedNow.add(const Duration(minutes: 5)),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Food Categories'), findsOneWidget);
      expect(find.text('Sign in to order your favourites'), findsNothing);

      // Logout clears session and requires OTP again on next login
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Logout'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Logout').last);
      await tester.pumpAndSettle();

      expect(find.text('Sign in to order your favourites'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('otp_code_field')), findsOneWidget);
    },
  );

  testWidgets(
    'OTP attempt limits enforce 5-min lock on 4th failure, 1-hour lock on 5th failure, persist across app restart, and auto-unlock',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      var currentTime = DateTime(2026, 12, 16, 12, 0, 0);
      final adapter = _FakeCustomerAuthAdapter(nowProvider: () => currentTime);
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'))
        ..httpClientAdapter = adapter;
      ApiService.setDioForTesting(dio);

      final store = InMemorySessionStore();

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          authService: AuthService(
            nowProvider: () => currentTime,
            sessionStore: store,
            allowOfflineFallback: false,
          ),
          nowProvider: () => currentTime,
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();

      // Attempts 1, 2, 3 -> "Incorrect OTP. Please try again."
      for (var i = 1; i <= 3; i++) {
        await tester.enterText(find.byKey(const Key('otp_code_field')), '00000$i');
        await tester.pump();
        await tester.tap(find.text('Verify OTP'));
        await tester.pumpAndSettle();
        expect(find.text('Incorrect OTP. Please try again.'), findsOneWidget);
        expect(
          find.text('Remaining attempts before temporary lock: ${4 - i}'),
          findsOneWidget,
        );
      }

      // 4th incorrect attempt -> 5-minute lockout + disabled Verify button
      await tester.enterText(find.byKey(const Key('otp_code_field')), '000004');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(
        find.text('Too many incorrect attempts. Try again in 05:00 minutes.'),
        findsOneWidget,
      );
      expect(find.text('Verification Locked'), findsOneWidget);
      final lockedBtn = tester.widget<ElevatedButton>(
        find.widgetWithText(ElevatedButton, 'Verification Locked'),
      );
      expect(lockedBtn.onPressed, isNull);

      // Reopen app (even with empty fresh local SessionStore -> server state prevents bypass!)
      currentTime = currentTime.add(const Duration(seconds: 30));
      final freshLocalStore = InMemorySessionStore();
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: freshLocalStore,
          authService: AuthService(
            nowProvider: () => currentTime,
            sessionStore: freshLocalStore,
            allowOfflineFallback: false,
          ),
          nowProvider: () => currentTime,
        ),
      );
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      expect(
        find.text('Too many incorrect attempts. Try again in 04:30 minutes.'),
        findsOneWidget,
      );

      // Advance past 5-min lock -> auto-unlocks & issues fresh OTP automatically
      currentTime = currentTime.add(const Duration(minutes: 5));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.text('Verification Locked'), findsNothing);
      expect(find.text('Verify OTP'), findsOneWidget);

      // 5th incorrect attempt -> 1-hour lock, 1-hour timer ticks every second
      await tester.enterText(find.byKey(const Key('otp_code_field')), '000005');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(
        find.text('Too many incorrect attempts. Try again in 59:59 minutes.'),
        findsOneWidget,
      );
      expect(find.text('Verification Locked'), findsOneWidget);

      currentTime = currentTime.add(const Duration(seconds: 2));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(
        find.text('Too many incorrect attempts. Try again in 59:58 minutes.'),
        findsOneWidget,
      );
      currentTime = currentTime.add(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(
        find.text('Too many incorrect attempts. Try again in 59:57 minutes.'),
        findsOneWidget,
      );

      // After 1-hour lock expires -> fresh OTP issued, valid OTP logs in & resets attempts
      currentTime = currentTime.add(const Duration(hours: 1));
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.text('Verify OTP'), findsOneWidget);
      final unlockedOtp = adapter.otpStates['9876543210']!.activeOtp!;
      await tester.enterText(find.byKey(const Key('otp_code_field')), unlockedOtp);
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(adapter.postedPhones, equals(['9876543210']));
      expect(adapter.otpStates['9876543210']?.attemptCount, equals(0));
      expect(find.text('Food Categories'), findsOneWidget);
    },
  );

  testWidgets(
    'OTP expires after 2 minutes rejecting even valid OTP, and 30s resend cooldown invalidates previous OTP',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      var currentTime = DateTime(2026, 12, 16, 12, 0, 0);
      final adapter = _FakeCustomerAuthAdapter(nowProvider: () => currentTime);
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'))
        ..httpClientAdapter = adapter;
      ApiService.setDioForTesting(dio);

      final store = InMemorySessionStore();
      final authService = AuthService(
        nowProvider: () => currentTime,
        sessionStore: store,
        allowOfflineFallback: false,
      );

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          authService: authService,
          nowProvider: () => currentTime,
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();

      final firstOtp = adapter.otpStates['9876543210']!.activeOtp!;

      // Initial state shows 02:00 OTP expiry and disabled Resend OTP in 00:30
      expect(find.text('OTP expires in 02:00'), findsOneWidget);
      expect(find.text('Resend OTP in 00:30'), findsOneWidget);
      final disabledResend = tester.widget<TextButton>(
        find.byKey(const Key('resend_otp_button')),
      );
      expect(disabledResend.onPressed, isNull);

      // Tick 1 second -> shows OTP expires in 01:59 and Resend OTP in 00:29
      currentTime = currentTime.add(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('OTP expires in 01:59'), findsOneWidget);
      expect(find.text('Resend OTP in 00:29'), findsOneWidget);

      // After 30 seconds -> Resend OTP button automatically enables
      currentTime = currentTime.add(const Duration(seconds: 29));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('OTP expires in 01:30'), findsOneWidget);
      expect(find.text('Resend OTP'), findsOneWidget);
      final enabledResend = tester.widget<TextButton>(
        find.byKey(const Key('resend_otp_button')),
      );
      expect(enabledResend.onPressed, isNotNull);

      // Tapping Resend OTP issues a NEW OTP and immediately invalidates firstOtp
      await tester.ensureVisible(find.byKey(const Key('resend_otp_button')));
      await tester.tap(find.byKey(const Key('resend_otp_button')));
      await tester.pumpAndSettle();

      final secondOtp = adapter.otpStates['9876543210']!.activeOtp!;
      expect(secondOtp, isNot(equals(firstOtp)));
      expect(find.text('OTP expires in 02:00'), findsOneWidget);
      expect(find.text('Resend OTP in 00:30'), findsOneWidget);

      // Old OTP is rejected immediately
      await tester.enterText(find.byKey(const Key('otp_code_field')), firstOtp);
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Incorrect OTP. Please try again.'), findsOneWidget);

      // Advance clock past 2 minutes -> secondOtp expires and is rejected even though correct
      currentTime = currentTime.add(const Duration(minutes: 2));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('OTP expires in 00:00'), findsOneWidget);
      expect(find.text('OTP has expired. Please resend OTP.'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('otp_code_field')), secondOtp);
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('OTP has expired. Please resend OTP.'), findsOneWidget);
      expect(adapter.postedPhones, isEmpty);

      // Resend again -> new 3rd OTP logs in cleanly
      await tester.ensureVisible(find.byKey(const Key('resend_otp_button')));
      await tester.tap(find.byKey(const Key('resend_otp_button')));
      await tester.pumpAndSettle();
      final thirdOtp = adapter.otpStates['9876543210']!.activeOtp!;
      expect(thirdOtp, isNot(equals(secondOtp)));

      await tester.enterText(find.byKey(const Key('otp_code_field')), thirdOtp);
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(adapter.postedPhones, equals(['9876543210']));
      expect(find.text('Food Categories'), findsOneWidget);
    },
  );

  testWidgets(
    'Demo OTP displays after Continue and shuffles to a new OTP on Resend OTP',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      var currentTime = DateTime(2026, 12, 18, 11, 0, 0);
      final store = InMemorySessionStore();
      var seq = 0;
      const codes = ['482913', '739104'];
      final authService = AuthService(
        nowProvider: () => currentTime,
        sessionStore: store,
        allowOfflineFallback: true,
        otpGenerator: ({previousOtp}) {
          final next = codes[seq % codes.length];
          seq += 1;
          return next;
        },
      );

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          authService: authService,
          nowProvider: () => currentTime,
        ),
      );
      await tester.pumpAndSettle();

      // Skip for now is removed
      expect(find.text('Skip for now'), findsNothing);

      // Enter phone and tap Continue -> displays Demo OTP
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();

      expect(find.text('Demo OTP: 482913'), findsOneWidget);

      // Wait 30s cooldown and tap Resend OTP -> shuffles to a new OTP
      currentTime = currentTime.add(const Duration(seconds: 30));
      await tester.pump(const Duration(seconds: 1));
      await tester.ensureVisible(find.byKey(const Key('resend_otp_button')));
      await tester.tap(find.byKey(const Key('resend_otp_button')));
      await tester.pumpAndSettle();

      expect(find.text('Demo OTP: 739104'), findsOneWidget);
      expect(find.text('Demo OTP: 482913'), findsNothing);

      // Old OTP fails, shuffled OTP succeeds
      await tester.enterText(find.byKey(const Key('otp_code_field')), '482913');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Incorrect OTP. Please try again.'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('otp_code_field')), '739104');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Food Categories'), findsOneWidget);
    },
  );
}
