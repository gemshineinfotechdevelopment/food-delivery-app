import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../data/dummy_food_data.dart';
import '../../models/food_model.dart';
import '../../providers/cart_provider.dart';
import '../../screens/auth/login_screen.dart';
import '../../screens/cart/cart_screen.dart';
import '../../screens/categories/categories_screen.dart';
import '../../screens/checkout/checkout_screen.dart';
import '../../screens/food_details/food_details_screen.dart';
import '../../screens/home/home_screen.dart';
import '../../screens/orders/order_history_screen.dart';
import '../../screens/orders/order_tracking_screen.dart';
import '../../screens/search/search_screen.dart';
import '../../widgets/common/custom_bottom_navigation.dart';

/// Centralized go_router configuration with a 4-tab bottom navigation shell.
class AppRoutes {
  const AppRoutes._();

  static final GlobalKey<NavigatorState> _rootNavigatorKey =
      GlobalKey<NavigatorState>();

  static GoRouter createRouter(CartProvider cartProvider) {
    return GoRouter(
      navigatorKey: _rootNavigatorKey,
      initialLocation: cartProvider.isLoggedIn ? '/' : '/login',
      refreshListenable: cartProvider,
      redirect: (context, state) {
        final isLoggingIn = state.matchedLocation == '/login';
        if (!cartProvider.isLoggedIn) {
          return isLoggingIn ? null : '/login';
        }
        if (isLoggingIn) {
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
                  path: '/categories',
                  builder: (context, state) {
                    final category = state.uri.queryParameters['category'];
                    return CategoriesScreen(initialCategory: category);
                  },
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/search',
                  builder: (context, state) => const SearchScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/cart',
                  builder: (context, state) => const CartScreen(),
                ),
              ],
            ),
          ],
        ),
        GoRoute(
          parentNavigatorKey: _rootNavigatorKey,
          path: '/food/:id',
          builder: (context, state) {
            final extra = state.extra;
            final food = extra is FoodModel
                ? extra
                : DummyFoodData.findById(state.pathParameters['id'] ?? '') ??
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
          builder: (context, state) => const OrderHistoryScreen(),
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
    final cartCount = context.select<CartProvider, int>(
      (cart) => cart.totalItemCount,
    );

    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: CustomBottomNavigationBar(
        currentIndex: navigationShell.currentIndex,
        cartCount: cartCount,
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
