import 'package:material_ui/material_ui.dart';

/// Application color tokens for the single-restaurant food delivery theme.
class AppColors {
  const AppColors._();

  static bool _isDark = false;

  /// Whether dark theme colors are currently active.
  static bool get isDark => _isDark;

  /// Updates the active palette mode (called by [ThemeProvider]).
  static void setDarkMode(bool isDark) {
    _isDark = isDark;
  }

  static const Color primary = Color(0xFFE23744);
  static const Color primaryDark = Color(0xFFCB202D);
  static const Color onPrimary = Color(0xFFFFFFFF);
  static const Color success = Color(0xFF16A34A);
  static const Color nonVegRed = Color(0xFFE23744);
  static const Color starGold = Color(0xFFF5A623);

  static Color get primarySoft =>
      _isDark ? const Color(0xFF3A1A20) : const Color(0xFFFDEBED);
  static Color get secondary =>
      _isDark ? const Color(0xFF1B1D24) : const Color(0xFFFFFFFF);
  static Color get background =>
      _isDark ? const Color(0xFF111217) : const Color(0xFFFFFFFF);
  static Color get surface =>
      _isDark ? const Color(0xFF1B1D24) : const Color(0xFFFFFFFF);
  static Color get textDark =>
      _isDark ? const Color(0xFFF3F4F6) : const Color(0xFF222222);
  static Color get textMuted =>
      _isDark ? const Color(0xFF9CA3AF) : const Color(0xFF686B78);
  static Color get border =>
      _isDark ? const Color(0xFF2D303B) : const Color(0xFFECEEF2);
  static Color get successSoft =>
      _isDark ? const Color(0xFF153120) : const Color(0xFFE8F8EE);
  static Color get divider =>
      _isDark ? const Color(0xFF262933) : const Color(0xFFF1F3F5);
}
