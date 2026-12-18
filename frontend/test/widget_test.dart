import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:food_delivery_app/core/constants/app_colors.dart';
import 'package:food_delivery_app/main.dart';
import 'package:food_delivery_app/services/session_store.dart';
import 'package:food_delivery_app/widgets/home/app_header.dart';
import 'package:food_delivery_app/widgets/home/category_card.dart';

Future<void> _loginWithMobile(
  WidgetTester tester, {
  String mobile = '9876543210',
}) async {
  expect(find.text('Sign in to order your favourites'), findsOneWidget);
  await tester.enterText(find.byType(TextFormField), mobile);
  await tester.pump();
  await tester.tap(find.text('Continue'));
  await tester.pumpAndSettle();

  expect(find.text('Enter the 6-digit OTP sent to your mobile'), findsOneWidget);
  await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
  await tester.pump();
  await tester.tap(find.text('Verify OTP'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('Mobile login allows only 10 digits and gates app access', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 19, 30)),
    );
    await tester.pumpAndSettle();

    // App opens on LoginScreen and blocks Home content until authenticated
    expect(find.text('Sign in to order your favourites'), findsOneWidget);
    expect(find.text('Food Categories'), findsNothing);

    // Non-digit characters are stripped and <10 digits fail validation
    await tester.enterText(find.byType(TextFormField), '12abc345');
    await tester.pump();
    expect(find.text('12345'), findsOneWidget);

    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(
      find.text('Please enter a valid 10-digit mobile number'),
      findsOneWidget,
    );
    expect(find.text('Food Categories'), findsNothing);

    // Input longer than 10 digits is capped at 10 digits and opens OTP verification
    await tester.enterText(find.byType(TextFormField), '9876543210999');
    await tester.pump();
    expect(find.text('9876543210'), findsOneWidget);

    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Enter the 6-digit OTP sent to your mobile'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('otp_code_field')), '123456');
    await tester.pump();
    await tester.tap(find.text('Verify OTP'));
    await tester.pumpAndSettle();
    expect(find.text('Food Categories'), findsOneWidget);
    expect(find.text('Recommended Dishes'), findsOneWidget);
  });

  testWidgets('Full single-restaurant ordering flow across screens', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 19, 30)),
    );
    await tester.pumpAndSettle();
    await _loginWithMobile(tester);

    // Home screen checks
    expect(find.text('SpiceCraft Kitchen'), findsOneWidget);
    expect(find.text('Food Categories'), findsOneWidget);
    expect(find.text('Recommended Dishes'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('History'), findsOneWidget);
    expect(
      find.descendant(
        of: find.byType(NavigationBar),
        matching: find.text('Cart'),
      ),
      findsNothing,
    );
    expect(
      find.descendant(
        of: find.byType(NavigationBar),
        matching: find.text('Categories'),
      ),
      findsNothing,
    );
    expect(
      find.descendant(
        of: find.byType(NavigationBar),
        matching: find.text('Search'),
      ),
      findsNothing,
    );
    expect(
      find.descendant(
        of: find.byType(NavigationBar),
        matching: find.text('Profile'),
      ),
      findsNothing,
    );

    // Search & filter icons sit to the right of Location, and search box starts collapsed
    expect(find.text('Search for dishes...'), findsNothing);
    final locationRectBefore = tester.getRect(find.byType(LocationSelector));
    final searchBtnRectBefore = tester.getRect(
      find.byKey(const Key('home_search_icon_button')),
    );
    final filterBtnRectBefore = tester.getRect(
      find.byKey(const Key('home_filter_icon_button')),
    );
    expect(searchBtnRectBefore.left, greaterThan(locationRectBefore.right));
    expect(filterBtnRectBefore.left, greaterThan(searchBtnRectBefore.right));

    // Tapping Search icon expands the search box symmetrically across header width & stays fixed on scroll
    await tester.tap(find.byKey(const Key('home_search_icon_button')));
    await tester.pumpAndSettle();
    final expandedFieldRect = tester.getRect(
      find.byKey(const Key('home_expanded_search_bar')),
    );
    final expandedContainerRect = tester.getRect(
      find.ancestor(
        of: find.byKey(const Key('home_expanded_search_bar')),
        matching: find.byType(Container),
      ).first,
    );
    expect(
      expandedContainerRect.left,
      closeTo(390 - expandedContainerRect.right, 1.0),
    );
    expect(expandedFieldRect.width, greaterThan(200));

    final searchPosBefore = tester.getTopLeft(find.text('Search for dishes...'));
    final verticalScrollable = find.byWidgetPredicate(
      (widget) => widget is Scrollable && widget.axis == Axis.vertical,
    );
    await tester.scrollUntilVisible(
      find.text('Special Offers'),
      250,
      scrollable: verticalScrollable,
    );
    expect(find.text('Special Offers'), findsOneWidget);
    expect(find.text('Search for dishes...'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Search for dishes...')),
      equals(searchPosBefore),
    );
    // Collapse search bar back into original search icon without shifting layout
    await tester.tap(find.byTooltip('Close search'));
    await tester.pumpAndSettle();
    expect(find.text('Search for dishes...'), findsNothing);
    expect(
      tester.getRect(find.byType(LocationSelector)),
      equals(locationRectBefore),
    );
    expect(
      tester.getRect(find.byKey(const Key('home_search_icon_button'))),
      equals(searchBtnRectBefore),
    );
    expect(
      tester.getRect(find.byKey(const Key('home_filter_icon_button'))),
      equals(filterBtnRectBefore),
    );

    // Tap a dish card from Recommended Dishes to open Food Details Screen
    await tester.ensureVisible(find.text('Veg Biryani').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Veg Biryani').first);
    await tester.pumpAndSettle();

    expect(find.text('Choose Portion Size'), findsOneWidget);
    expect(find.text('Add to Cart • ₹249'), findsOneWidget);

    // Add to Cart from Food Details
    await tester.tap(find.text('Add to Cart • ₹249'));
    await tester.pumpAndSettle();

    // Navigate to Cart via SnackBar action
    await tester.tap(find.text('View Cart'));
    await tester.pumpAndSettle();

    expect(find.text('Your Cart (1)'), findsOneWidget);
    expect(find.text('Bill Details'), findsOneWidget);

    // Proceed to Checkout
    await tester.tap(find.text('Proceed to Checkout'));
    await tester.pumpAndSettle();

    expect(find.text('Checkout'), findsOneWidget);
    expect(find.text('Cash on Delivery'), findsOneWidget);

    // First-time user enters Name & Delivery Address on Checkout
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Customer Name'),
      'Priya Nair',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Delivery Address *'),
      '12 MG Road, Indiranagar, Bengaluru',
    );
    await tester.pump();

    // Place Order -> navigates to Order Tracking
    await tester.tap(find.textContaining('Place Order'));
    await tester.pumpAndSettle();

    expect(find.text('Order Progress'), findsOneWidget);
    expect(find.text('Order Placed'), findsOneWidget);
    expect(find.text('Out for Delivery'), findsOneWidget);

    // Back to Home -> verify stored name & address in Home header + Profile
    await tester.tap(find.text('Back to Home'));
    await tester.pumpAndSettle();
    expect(find.text('SpiceCraft Kitchen'), findsOneWidget);
    expect(find.textContaining('12 MG Road'), findsOneWidget);

    await tester.tap(find.text('History'));
    await tester.pumpAndSettle();
    expect(find.text('Order History'), findsOneWidget);
    expect(find.text('Order #SC-10430'), findsOneWidget);
    expect(find.text('1x Veg Biryani'), findsWidgets);
  });

  testWidgets('Categories, Search, and Home Header Profile -> My Orders & Logout', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 19, 30)),
    );
    await tester.pumpAndSettle();
    await _loginWithMobile(tester, mobile: '9123456789');

    // See All -> Categories page -> Back
    await tester.tap(find.text('See All').first);
    await tester.pumpAndSettle();
    expect(find.text('Menu Categories'), findsOneWidget);
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

    // Top Search icon -> expands inline search box + empty state -> Close
    await tester.tap(find.byKey(const Key('home_search_icon_button')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home_expanded_search_bar')), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'NonExistentDishXYZ');
    await tester.pumpAndSettle();
    expect(
      find.text('No dishes found for "NonExistentDishXYZ"'),
      findsOneWidget,
    );

    // Close expanded search -> tap top-right Profile icon -> verify Profile sheet & My Orders
    await tester.tap(find.byTooltip('Close search'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('SpiceCraft Customer'), findsOneWidget);
    expect(find.text('+91 91234 56789'), findsOneWidget);
    await tester.tap(find.text('My Orders'));
    await tester.pumpAndSettle();
    expect(find.text('Order History'), findsOneWidget);

    // Back to Home -> open Profile sheet again -> Logout -> returns to LoginScreen
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Profile'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Logout'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Logout').last);
    await tester.pumpAndSettle();
    expect(find.text('Sign in to order your favourites'), findsOneWidget);
  });

  testWidgets('Home sort button opens sort options without navigating to Search', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(const FoodDeliveryApp(enforceMealTime: false));
    await tester.pumpAndSettle();
    await _loginWithMobile(tester);

    // Tap the sort button in the Home search bar
    await tester.tap(find.byIcon(Icons.tune_rounded));
    await tester.pumpAndSettle();

    // Sort sheet opens and stays on Home (did NOT navigate to Search Menu)
    expect(find.text('Sort Dishes'), findsOneWidget);
    expect(find.text('Search Menu'), findsNothing);
    expect(find.text('Price: Low to High'), findsOneWidget);

    // Choose Price: Low to High -> Belgian Choco Lava Cake (₹179) moves ahead of Butter Chicken (₹349)
    await tester.tap(find.text('Price: Low to High'));
    await tester.pumpAndSettle();

    expect(find.text('Search Menu'), findsNothing);
    expect(find.text('Sorted by: Price: Low to High'), findsOneWidget);

    final verticalScrollable = find.byWidgetPredicate(
      (widget) => widget is Scrollable && widget.axis == Axis.vertical,
    );
    await tester.ensureVisible(find.text('Belgian Choco Lava Cake'));
    await tester.pumpAndSettle();
    expect(find.text('Belgian Choco Lava Cake'), findsOneWidget);
    final lavaY = tester.getTopLeft(find.text('Belgian Choco Lava Cake')).dy;
    final butterY = tester.getTopLeft(find.text('Butter Chicken & Garlic Naan')).dy;
    expect(lavaY, lessThan(butterY));

    // Reset restores default order
    tester.state<ScrollableState>(verticalScrollable).position.jumpTo(0);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Reset'));
    await tester.pumpAndSettle();
    expect(find.text('Sorted by: Price: Low to High'), findsNothing);
  });

  testWidgets('Product-level Veg/Non-Veg filter combines cleanly with independent categories', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(const FoodDeliveryApp(enforceMealTime: false));
    await tester.pumpAndSettle();
    await _loginWithMobile(tester);

    final categoryListFinder = find.byType(CategoryList);
    expect(
      find.descendant(of: categoryListFinder, matching: find.text('All')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: categoryListFinder, matching: find.text('Veg')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: categoryListFinder, matching: find.text('Non-Veg')),
      findsOneWidget,
    );
    expect(find.text('Veg Categories'), findsNothing);
    expect(find.text('Non-Veg Categories'), findsNothing);

    // Categories remain independent of food type
    expect(
      find.descendant(of: categoryListFinder, matching: find.text('Biryani')),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: categoryListFinder,
        matching: find.text('Idly'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: categoryListFinder,
        matching: find.text('Dosa'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: categoryListFinder,
        matching: find.text('North Indian'),
      ),
      findsNothing,
    );

    // Filter Home by Veg -> only Veg dishes appear
    await tester.tap(
      find.descendant(of: categoryListFinder, matching: find.text('Veg')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Chicken Biryani'), findsNothing);
    expect(find.text('Veg Biryani'), findsWidgets);

    // Filter Home by Non-Veg -> only Non-Veg dishes appear
    await tester.tap(
      find.descendant(of: categoryListFinder, matching: find.text('Non-Veg')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Veg Biryani'), findsNothing);
    expect(find.text('Butter Chicken & Garlic Naan'), findsWidgets);

    // Tap All -> allows browsing all products again
    await tester.tap(
      find.descendant(of: categoryListFinder, matching: find.text('All')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Butter Chicken & Garlic Naan'), findsWidgets);
    expect(find.text('Veg Biryani'), findsWidgets);

    // Open Biryani category -> shows both Veg and Non-Veg Biryani under one category
    await tester.tap(
      find.descendant(of: categoryListFinder, matching: find.text('Biryani')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Biryani • All (3)'), findsOneWidget);
    expect(find.text('Chicken Biryani'), findsOneWidget);
    expect(find.text('Veg Biryani'), findsOneWidget);
    expect(find.text('Mutton Biryani'), findsOneWidget);

    // Combine Category (Biryani) + Veg filter -> shows Veg Biryani only
    await tester.tap(find.text('Veg').first);
    await tester.pumpAndSettle();
    expect(find.text('Biryani • Veg (1)'), findsOneWidget);
    expect(find.text('Veg Biryani'), findsOneWidget);
    expect(find.text('Chicken Biryani'), findsNothing);

    // Combine Category (Biryani) + Non-Veg filter -> shows Chicken & Mutton Biryani only
    await tester.tap(find.text('Non-Veg').first);
    await tester.pumpAndSettle();
    expect(find.text('Biryani • Non-Veg (2)'), findsOneWidget);
    expect(find.text('Chicken Biryani'), findsOneWidget);
    expect(find.text('Mutton Biryani'), findsOneWidget);
    expect(find.text('Veg Biryani'), findsNothing);

    // Switch category to Rice while Non-Veg stays selected -> Egg Fried Rice
    final horizontalCatScroll = find.byWidgetPredicate(
      (w) => w is Scrollable && w.axis == Axis.horizontal,
    );
    await tester.scrollUntilVisible(
      find.text('Rice'),
      120,
      scrollable: horizontalCatScroll.first,
    );
    await tester.tap(find.text('Rice').first);
    await tester.pumpAndSettle();
    expect(find.text('Rice • Non-Veg (2)'), findsOneWidget);
    expect(find.text('Egg Fried Rice'), findsOneWidget);

    // Switch to Veg + Idly -> shows only Idly
    await tester.tap(find.text('Veg').first);
    await tester.pumpAndSettle();
    tester
        .state<ScrollableState>(horizontalCatScroll.first)
        .position
        .jumpTo(0);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Idly').first);
    await tester.pumpAndSettle();
    expect(find.text('Idly • Veg (1)'), findsOneWidget);
    expect(find.text('Idly'), findsWidgets);
    expect(find.text('Dosa'), findsWidgets);

    // Switch to Veg + Dosa -> shows only Dosa
    await tester.tap(find.text('Dosa').first);
    await tester.pumpAndSettle();
    expect(find.text('Dosa • Veg (1)'), findsOneWidget);

    // Back button returns to Home Page
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    expect(find.text('Food Categories'), findsOneWidget);
  });

  testWidgets('See All opens Categories Page and Top Search opens Search Page with back navigation', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      FoodDeliveryApp(nowProvider: () => DateTime(2026, 12, 12, 19, 30)),
    );
    await tester.pumpAndSettle();
    await _loginWithMobile(tester);

    // 1. Tap "See All" on Food Categories -> navigates to dedicated Categories Page with back button
    await tester.tap(find.text('See All').first);
    await tester.pumpAndSettle();
    expect(find.text('Menu Categories'), findsOneWidget);
    expect(find.byTooltip('Back'), findsOneWidget);

    // Back returns to Home Page
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    expect(find.text('Recommended Dishes'), findsOneWidget);

    // 2. Tap Search icon beside Location -> opens expanded search box, filters & clears
    await tester.tap(find.byKey(const Key('home_search_icon_button')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home_expanded_search_bar')), findsOneWidget);
    expect(find.byTooltip('Close search'), findsOneWidget);

    // Search by food name and clear search
    await tester.enterText(find.byType(TextField), 'Biryani');
    await tester.pumpAndSettle();
    expect(find.text('Chicken Biryani'), findsWidgets);
    expect(find.text('Veg Biryani'), findsWidgets);
    expect(find.byTooltip('Clear search'), findsOneWidget);

    await tester.tap(find.byTooltip('Clear search'));
    await tester.pumpAndSettle();
    expect(find.text('Recommended Dishes'), findsOneWidget);

    // Close expanded search box
    await tester.tap(find.byTooltip('Close search'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home_expanded_search_bar')), findsNothing);
    expect(find.text('Recommended Dishes'), findsOneWidget);
  });

  testWidgets(
    'First-time user adds address from Home, sees empty Checkout Name, and assigns another mobile number for order',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: InMemorySessionStore(),
          nowProvider: () => DateTime(2026, 12, 12, 19, 30),
        ),
      );
      await tester.pumpAndSettle();
      await _loginWithMobile(tester, mobile: '9876543210');

      // First-time user taps Add Address in Home header and saves an address there
      expect(find.text('Add Address:'), findsOneWidget);
      await tester.tap(find.text('Add Address:'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('home_sheet_add_address_button')));
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byKey(const Key('address_sheet_full_field')),
        '42 Anna Salai, Teynampet, Chennai',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('address_sheet_save_button')));
      await tester.pumpAndSettle();

      // Home header immediately reflects stored address
      expect(find.textContaining('42 Anna Salai'), findsOneWidget);

      // Add a dish and proceed to Checkout
      await tester.ensureVisible(find.text('Veg Biryani').first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Veg Biryani').first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add to Cart • ₹249'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('View Cart'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Proceed to Checkout'));
      await tester.pumpAndSettle();

      // Checkout reflects Home-added address and leaves first-time Name empty
      expect(find.textContaining('42 Anna Salai'), findsOneWidget);
      expect(find.widgetWithText(TextFormField, 'Delivery Address *'), findsNothing);
      final nameField = tester.widget<TextFormField>(
        find.byKey(const Key('checkout_customer_name_field')),
      );
      expect(nameField.controller?.text, isEmpty);

      // Customer assigns another person's mobile number using Change button
      expect(find.text('+91 98765 43210'), findsOneWidget);
      await tester.tap(find.byKey(const Key('checkout_change_phone_button')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('checkout_customer_phone_field')),
        '9123456789',
      );
      await tester.enterText(
        find.byKey(const Key('checkout_customer_name_field')),
        'Arjun Verma',
      );
      await tester.pump();

      await tester.tap(find.textContaining('Place Order'));
      await tester.pumpAndSettle();
      expect(find.text('Order Progress'), findsOneWidget);

      // Logged-in account phone in Profile remains the user's own number (+91 98765 43210)
      await tester.tap(find.text('Back to Home'));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      expect(find.text('+91 98765 43210'), findsOneWidget);
      expect(find.text('Arjun Verma'), findsOneWidget);
    },
  );

  testWidgets(
    'Profile switches cleanly between Light Theme and Dark Theme and persists across reload',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        AppColors.setDarkMode(false);
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final store = InMemorySessionStore();
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 12, 19, 30),
        ),
      );
      await tester.pumpAndSettle();
      await _loginWithMobile(tester);

      // Defaults to Light Theme
      expect(AppColors.isDark, isFalse);
      expect(
        Theme.of(tester.element(find.text('Food Categories'))).brightness,
        equals(Brightness.light),
      );

      // Open Profile sheet and tap Dark Theme
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      expect(find.text('Light Theme'), findsOneWidget);
      expect(find.text('Dark Theme'), findsOneWidget);

      await tester.tap(find.byKey(const Key('profile_dark_theme_option')));
      await tester.pumpAndSettle();

      expect(AppColors.isDark, isTrue);
      expect(
        Theme.of(tester.element(find.text('Food Categories'))).brightness,
        equals(Brightness.dark),
      );

      // Reload app -> Dark Theme persists
      await tester.pumpWidget(
        FoodDeliveryApp(
          key: UniqueKey(),
          sessionStore: store,
          nowProvider: () => DateTime(2026, 12, 12, 19, 30),
        ),
      );
      await tester.pumpAndSettle();
      expect(AppColors.isDark, isTrue);
      expect(
        Theme.of(tester.element(find.text('Food Categories'))).brightness,
        equals(Brightness.dark),
      );

      // Open Profile sheet and switch back to Light Theme
      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('profile_light_theme_option')));
      await tester.pumpAndSettle();

      expect(AppColors.isDark, isFalse);
      expect(
        Theme.of(tester.element(find.text('Food Categories'))).brightness,
        equals(Brightness.light),
      );
    },
  );
}
