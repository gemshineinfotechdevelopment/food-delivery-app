import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../data/dummy_food_data.dart';
import '../../models/auth_user_model.dart';
import '../../models/category_model.dart';
import '../../models/food_model.dart';
import '../../models/order_model.dart';
import '../../providers/cart_provider.dart';
import '../../providers/menu_provider.dart';
import '../../screens/auth/login_screen.dart';
import '../../screens/auth/otp_verification_screen.dart';
import '../../screens/cart/cart_screen.dart';
import '../../screens/categories/categories_screen.dart';
import '../../screens/checkout/checkout_screen.dart';
import '../../screens/food_details/food_details_screen.dart';
import '../../screens/home/home_screen.dart';
import '../../screens/orders/order_history_screen.dart';
import '../../screens/orders/order_tracking_screen.dart';
import '../../screens/recommended/recommended_dishes_screen.dart';
import '../../screens/search/search_screen.dart';
import '../../widgets/common/custom_bottom_navigation.dart';

/// Centralized go_router configuration with a 2-tab bottom navigation shell.
class AppRoutes {
  const AppRoutes._();

  static final GlobalKey<NavigatorState> _rootNavigatorKey =
      GlobalKey<NavigatorState>();

  static GoRouter createRouter(CartProvider cartProvider) {
    return GoRouter(
      navigatorKey: _rootNavigatorKey,
      refreshListenable: cartProvider,
      redirect: (context, state) {
        final location = state.matchedLocation;
        final isAuthRoute = location == '/login' || location == '/otp';
        if (!cartProvider.isLoggedIn) {
          if (location == '/otp' && state.extra is! OtpChallenge) {
            return '/login';
          }
          return isAuthRoute ? null : '/login';
        }
        if (isAuthRoute) {
          return '/';
        }
        return null;
      },
      routes: [
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/login',
          builder: (context, state) => const LoginScreen(),
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/otp',
          builder: (context, state) {
            final challenge = state.extra as OtpChallenge;
            return OtpVerificationScreen(challenge: challenge);
          },
        ),
        StatefulShellRoute.indexedStack(
          builder: (context, state, navigationShell) {
            return _MainNavigationShell(navigationShell: navigationShell);
          },
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/',
                  builder: (context, state) => const HomeScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/history',
                  builder: (context, state) => const OrderHistoryScreen(),
                ),
              ],
            ),
          ],
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/cart',
          builder: (context, state) => const CartScreen(),
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/categories',
          builder: (context, state) {
            final category = state.uri.queryParameters['category'];
            final foodType = FoodType.fromQuery(
              state.uri.queryParameters['food_type'] ??
                  state.uri.queryParameters['diet'],
            );
            return CategoriesScreen(
              initialFoodType: foodType,
              initialCategory: category,
              showBackButton: true,
            );
          },
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/recommended',
          builder: (context, state) {
            final foodType = FoodType.fromQuery(
              state.uri.queryParameters['food_type'] ??
                  state.uri.queryParameters['diet'],
            );
            return RecommendedDishesScreen(initialFoodType: foodType);
          },
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/search',
          builder: (context, state) => const SearchScreen(
            showBackButton: true,
            autofocus: true,
          ),
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/food/:id',
          builder: (context, state) {
            final extra = state.extra;
            final id = state.pathParameters['id'] ?? '';
            final menuProvider = context.read<MenuProvider>();
            final food = extra is FoodModel
                ? extra
                : menuProvider.findFoodById(id) ??
                    DummyFoodData.findById(id) ??
                    DummyFoodData.foods.first;
            return FoodDetailsScreen(food: food);
          },
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/checkout',
          builder: (context, state) => const CheckoutScreen(),
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/orders',
          builder: (context, state) =>
              const OrderHistoryScreen(showBackButton: true),
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/orders/:id',
          builder: (context, state) {
            final id = state.pathParameters['id'] ?? '';
            return OrderTrackingScreen(orderId: id);
          },
        ),
      ],
    );
  }
}

class _MainNavigationShell extends StatelessWidget {
  const _MainNavigationShell({required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final activeOrderCount = context.select<CartProvider, int>(
      (cart) => cart.orders
          .where((order) => order.status != OrderStatus.delivered)
          .length,
    );

    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: CustomBottomNavigationBar(
        currentIndex: navigationShell.currentIndex,
        activeOrderCount: activeOrderCount,
        onTap: (index) {
          navigationShell.goBranch(
            index,
            initialLocation: index == navigationShell.currentIndex,
          );
        },
      ),
    );
  }
}
