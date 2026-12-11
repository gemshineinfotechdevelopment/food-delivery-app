import 'session_store_stub.dart'
    if (dart.library.js_interop) 'session_store_web.dart'
    if (dart.library.io) 'session_store_io.dart';

/// Platform abstraction for persisting session cookies and local cache data.
abstract class SessionStore {
  String? read(String key);
  void write(String key, String value);
  void remove(String key);

  String? readCookie(String name);
  void writeCookie(
    String name,
    String value, {
    int maxAgeSeconds = 60 * 60 * 24 * 30,
  });
  void deleteCookie(String name);
}

/// Returns the platform-appropriate [SessionStore] implementation.
SessionStore createSessionStore() => createPlatformSessionStore();

/// In-memory [SessionStore] useful for unit/widget tests simulating reloads.
class InMemorySessionStore implements SessionStore {
  final Map<String, String> _cache = {};
  final Map<String, String> _cookies = {};

  @override
  String? read(String key) => _cache[key];

  @override
  void write(String key, String value) {
    _cache[key] = value;
  }

  @override
  void remove(String key) {
    _cache.remove(key);
  }

  @override
  String? readCookie(String name) => _cookies[name];

  @override
  void writeCookie(
    String name,
    String value, {
    int maxAgeSeconds = 60 * 60 * 24 * 30,
  }) {
    if (maxAgeSeconds <= 0) {
      _cookies.remove(name);
      return;
    }
    _cookies[name] = value;
  }

  @override
  void deleteCookie(String name) {
    _cookies.remove(name);
  }
}
