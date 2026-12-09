import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Centralized runtime environment configuration for the Flutter frontend.
class Env {
  const Env._();

  static const String _dartDefineApiUrl = String.fromEnvironment(
    'API_BASE_URL',
  );
  static const String _dartDefineAppEnv = String.fromEnvironment('APP_ENV');

  /// Base URL of the Next.js backend API.
  ///
  /// Resolution order: `--dart-define=API_BASE_URL=...`, `.env`, then a
  /// platform-appropriate local default (`10.0.2.2` for Android, `localhost`
  /// for Web and desktop/iOS).
  static String get apiBaseUrl {
    if (_dartDefineApiUrl.isNotEmpty) {
      return _dartDefineApiUrl;
    }

    final fromDotEnv = _getDotEnvValue('API_BASE_URL');
    if (fromDotEnv != null && fromDotEnv.isNotEmpty) {
      return fromDotEnv;
    }

    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000';
    }
    return 'http://localhost:3000';
  }

  /// Current application environment name (e.g., `development`, `production`).
  static String get appEnv {
    if (_dartDefineAppEnv.isNotEmpty) {
      return _dartDefineAppEnv;
    }
    return _getDotEnvValue('APP_ENV') ?? 'development';
  }

  static String? _getDotEnvValue(String key) {
    if (!dotenv.isInitialized) {
      return null;
    }
    return dotenv.maybeGet(key);
  }
}
