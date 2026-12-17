import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';

/// Shared typography presets used across screens and components.
class AppTextStyles {
  const AppTextStyles._();

  static TextStyle get h1 => TextStyle(
        fontSize: 22,
        fontWeight: FontWeight.w800,
        color: AppColors.textDark,
        letterSpacing: -0.4,
      );

  static TextStyle get h2 => TextStyle(
        fontSize: 18,
        fontWeight: FontWeight.w800,
        color: AppColors.textDark,
        letterSpacing: -0.3,
      );

  static TextStyle get h3 => TextStyle(
        fontSize: 16,
        fontWeight: FontWeight.w700,
        color: AppColors.textDark,
      );

  static TextStyle get title => TextStyle(
        fontSize: 14.5,
        fontWeight: FontWeight.w700,
        color: AppColors.textDark,
      );

  static TextStyle get body => TextStyle(
        fontSize: 13.5,
        fontWeight: FontWeight.w400,
        color: AppColors.textDark,
        height: 1.4,
      );

  static TextStyle get bodyMuted => TextStyle(
        fontSize: 12.5,
        fontWeight: FontWeight.w500,
        color: AppColors.textMuted,
        height: 1.35,
      );

  static TextStyle get caption => TextStyle(
        fontSize: 11.5,
        fontWeight: FontWeight.w600,
        color: AppColors.textMuted,
      );

  static TextStyle get price => TextStyle(
        fontSize: 15.5,
        fontWeight: FontWeight.w800,
        color: AppColors.textDark,
      );

  static TextStyle get button => const TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w700,
        color: AppColors.onPrimary,
      );
}
