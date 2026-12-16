import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/api_service.dart';
import 'package:food_delivery_app/services/auth_service.dart';
import 'package:food_delivery_app/services/session_store.dart';

class _FakeCustomerAuthAdapter implements HttpClientAdapter {
  final List<String> postedPhones = [];
  final Map<String, Map<String, dynamic>> usersByPhone = {};

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.path.contains('/api/auth/customer-login')) {
      final rawData = options.data;
      final map = rawData is Map
          ? Map<String, dynamic>.from(rawData)
          : <String, dynamic>{};
      final rawPhone = (map['phone'] ?? '').toString();
      final digits = rawPhone.replaceAll(RegExp(r'\D'), '');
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
    'Demo OTP 123456 flow validates mobile, rejects invalid OTP, saves user, persists session, and requires OTP after logout',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final adapter = _FakeCustomerAuthAdapter();
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'))
        ..httpClientAdapter = adapter;
      ApiService.setDioForTesting(dio);

      final store = InMemorySessionStore();

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 16, 12, 0),
        ),
      );
      await tester.pumpAndSettle();

      // Default +91 country code and validation before sending OTP
      expect(find.text('+91'), findsOneWidget);
      await tester.enterText(find.byKey(const Key('login_phone_field')), '1234');
      await tester.pump();
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();
      expect(
        find.text('Please enter a valid 10-digit mobile number'),
        findsOneWidget,
      );
      expect(find.text('OTP Verification'), findsNothing);

      // Valid 10-digit mobile navigates to OTP Verification showing Demo OTP 123456
      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();

      expect(find.text('OTP Verification'), findsOneWidget);
      expect(find.text('Demo OTP is 123456'), findsOneWidget);
      expect(find.textContaining('Sent to +91 98765 43210'), findsOneWidget);

      // Invalid OTP shows exact error message
      await tester.enterText(find.byKey(const Key('otp_code_field')), '654321');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Invalid OTP. Please try again.'), findsOneWidget);
      expect(adapter.postedPhones, isEmpty);

      // Back navigation returns to LoginScreen cleanly
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      expect(find.text('Sign in with mobile'), findsOneWidget);

      // Send OTP again and verify with fixed demo OTP 123456
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(adapter.postedPhones, equals(['9876543210']));
      expect(find.text('Food Categories'), findsOneWidget);

      // Reopen app -> session stays logged in without requiring OTP
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 16, 12, 5),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Food Categories'), findsOneWidget);
      expect(find.text('Sign in with mobile'), findsNothing);

      // Logout clears session and requires OTP again on next login
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Logout'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Logout').last);
      await tester.pumpAndSettle();

      expect(find.text('Sign in with mobile'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('login_phone_field')),
        '9876543210',
      );
      await tester.pump();
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();
      expect(find.text('OTP Verification'), findsOneWidget);
    },
  );

  testWidgets(
    'OTP expires after 2 minutes and Resend OTP issues a fresh 2-minute window',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final adapter = _FakeCustomerAuthAdapter();
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'))
        ..httpClientAdapter = adapter;
      ApiService.setDioForTesting(dio);

      var currentTime = DateTime(2026, 12, 16, 12, 0, 0);
      final authService = AuthService(
        nowProvider: () => currentTime,
        allowOfflineFallback: false,
      );

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: InMemorySessionStore(),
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
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();

      // Advance clock past 2 minutes -> OTP expires
      currentTime = currentTime.add(const Duration(minutes: 2, seconds: 5));
      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(find.text('OTP has expired. Please resend OTP.'), findsOneWidget);
      expect(find.text('OTP Expired'), findsOneWidget);
      expect(adapter.postedPhones, isEmpty);

      // Resend OTP refreshes the 2-minute validity window and lets user verify
      await tester.tap(find.text('Resend OTP'));
      await tester.pumpAndSettle();
      expect(find.text('OTP Expired'), findsNothing);

      await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
      await tester.pump();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(adapter.postedPhones, equals(['9876543210']));
      expect(find.text('Food Categories'), findsOneWidget);
    },
  );
}
