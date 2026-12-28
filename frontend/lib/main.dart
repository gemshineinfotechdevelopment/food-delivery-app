import 'package:flutter_riverpod/flutter_riverpod.dart' show ProviderScope;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'core/routes/app_routes.dart';
import 'core/theme/app_theme.dart';
import 'data/dummy_food_data.dart';
import 'providers/cart_provider.dart';
import 'providers/meal_availability_provider.dart';
import 'providers/menu_provider.dart';
import 'providers/theme_provider.dart';
import 'services/auth_service.dart';
import 'services/session_store.dart';

void main() {
  runApp(const FoodDeliveryApp(enablePolling: true));
}

class FoodDeliveryApp extends StatefulWidget {
  const FoodDeliveryApp({
    super.key,
    this.sessionStore,
    this.authService,
    this.enforceMealTime = true,
    this.enablePolling = false,
    this.nowProvider,
  });

  final SessionStore? sessionStore;
  final AuthService? authService;
  final bool enforceMealTime;
  final bool enablePolling;
  final DateTime Function()? nowProvider;

  @override
  State<FoodDeliveryApp> createState() => _FoodDeliveryAppState();
}

class _FoodDeliveryAppState extends State<FoodDeliveryApp>
    with WidgetsBindingObserver {
  late final CartProvider _cartProvider;
  late final MenuProvider _menuProvider;
  late final ThemeProvider _themeProvider;
  late final AuthService _authService;
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final imageCache = PaintingBinding.instance.imageCache;
    if (imageCache.maximumSize < 200) {
      imageCache.maximumSize = 200;
    }
    if (imageCache.maximumSizeBytes < (100 << 20)) {
      imageCache.maximumSizeBytes = 100 << 20;
    }
    final effectiveSessionStore = widget.sessionStore ?? createSessionStore();
    _themeProvider = ThemeProvider(sessionStore: effectiveSessionStore);
    _cartProvider = CartProvider(sessionStore: effectiveSessionStore);
    _menuProvider = MenuProvider(
      autoLoad: widget.enforceMealTime,
      enablePolling: widget.enablePolling,
      enforceMealTime: widget.enforceMealTime,
      nowProvider: widget.nowProvider,
    );
    _menuProvider.addListener(_onMenuUpdated);
    if (widget.enablePolling) {
      _cartProvider.startOrderStatusPolling();
    }
    _authService =
        widget.authService ??
        AuthService(
          nowProvider: widget.nowProvider,
          sessionStore: effectiveSessionStore,
          allowOfflineFallback: !widget.enablePolling,
        );
    _router = AppRoutes.createRouter(_cartProvider);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && widget.enablePolling) {
      _menuProvider.refreshMenu(showLoader: false);
      _cartProvider.syncOrdersFromBackend();
    }
  }

  void _onMenuUpdated() {
    if (_menuProvider.isBackendConnected) {
      _cartProvider.syncPricesWithCatalog(_menuProvider.allFoods);
      if (_menuProvider.hasServerCoupons) {
        _cartProvider.syncCoupons(_menuProvider.coupons);
      }
    }
  }

  @override
  void dispose() {
    _menuProvider.removeListener(_onMenuUpdated);
    WidgetsBinding.instance.removeObserver(this);
    _router.dispose();
    _menuProvider.dispose();
    _cartProvider.dispose();
    _themeProvider.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ProviderScope(
      overrides: [
        menuProviderInstanceProvider.overrideWithValue(_menuProvider),
      ],
      child: MultiProvider(
        providers: [
          Provider<AuthService>.value(value: _authService),
          ChangeNotifierProvider.value(value: _themeProvider),
          ChangeNotifierProvider.value(value: _cartProvider),
          ChangeNotifierProvider.value(value: _menuProvider),
        ],
        child: AnimatedBuilder(
          animation: _themeProvider,
          builder: (context, _) {
            return MaterialApp.router(
              title: RestaurantProfile.name,
              debugShowCheckedModeBanner: false,
              theme: AppTheme.lightTheme,
              darkTheme: AppTheme.darkTheme,
              themeMode: _themeProvider.themeMode,
              routerConfig: _router,
            );
          },
        ),
      ),
    );
  }
}
