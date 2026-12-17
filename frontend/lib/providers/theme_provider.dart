import 'package:material_ui/material_ui.dart';

import '../core/constants/app_colors.dart';
import '../services/session_store.dart';

/// Persists and broadcasts Light / Dark theme preference across the app.
class ThemeProvider extends ChangeNotifier {
  ThemeProvider({SessionStore? sessionStore})
      : _sessionStore = sessionStore ?? createSessionStore() {
    _restoreTheme();
  }

  static const String _themeStorageKey = 'sc_theme_mode_v1';

  final SessionStore _sessionStore;
  ThemeMode _themeMode = ThemeMode.light;

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;

  void _restoreTheme() {
    final saved = _sessionStore.read(_themeStorageKey);
    _themeMode = saved == 'dark' ? ThemeMode.dark : ThemeMode.light;
    AppColors.setDarkMode(isDark);
  }

  void setThemeMode(ThemeMode mode) {
    final normalized =
        mode == ThemeMode.dark ? ThemeMode.dark : ThemeMode.light;
    if (_themeMode == normalized && AppColors.isDark == (normalized == ThemeMode.dark)) {
      return;
    }
    _themeMode = normalized;
    AppColors.setDarkMode(isDark);
    _sessionStore.write(_themeStorageKey, isDark ? 'dark' : 'light');
    notifyListeners();
  }

  void setLightTheme() => setThemeMode(ThemeMode.light);

  void setDarkTheme() => setThemeMode(ThemeMode.dark);

  void toggleTheme() =>
      setThemeMode(isDark ? ThemeMode.light : ThemeMode.dark);
}
