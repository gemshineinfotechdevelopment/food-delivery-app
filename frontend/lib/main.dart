import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'core/routes/app_routes.dart';
import 'core/theme/app_theme.dart';
import 'data/dummy_food_data.dart';
import 'providers/cart_provider.dart';
import 'services/session_store.dart';

void main() {
  runApp(const FoodDeliveryApp());
}

class FoodDeliveryApp extends StatefulWidget {
  const FoodDeliveryApp({super.key, this.sessionStore});

  final SessionStore? sessionStore;

  @override
  State<FoodDeliveryApp> createState() => _FoodDeliveryAppState();
}

class _FoodDeliveryAppState extends State<FoodDeliveryApp> {
  late final CartProvider _cartProvider;
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    _cartProvider = CartProvider(sessionStore: widget.sessionStore);
    _router = AppRoutes.createRouter(_cartProvider);
  }

  @override
  void dispose() {
    _router.dispose();
    _cartProvider.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider.value(
      value: _cartProvider,
      child: MaterialApp.router(
        title: RestaurantProfile.name,
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme,
        routerConfig: _router,
      ),
    );
  }
}
