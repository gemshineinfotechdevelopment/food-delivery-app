import 'dart:js_interop';

import 'session_store.dart';

@JS('window.localStorage')
external _WebStorage? get _localStorage;

@JS('document')
external _WebDocument? get _document;

extension type _WebStorage(JSObject _) implements JSObject {
  external String? getItem(String key);
  external void setItem(String key, String value);
  external void removeItem(String key);
}

extension type _WebDocument(JSObject _) implements JSObject {
  external String get cookie;
  external set cookie(String value);
}

SessionStore createPlatformSessionStore() => _WebSessionStore();

class _WebSessionStore implements SessionStore {
  @override
  String? read(String key) {
    try {
      return _localStorage?.getItem(key);
    } catch (_) {
      return null;
    }
  }

  @override
  void write(String key, String value) {
    try {
      _localStorage?.setItem(key, value);
    } catch (_) {}
  }

  @override
  void remove(String key) {
    try {
      _localStorage?.removeItem(key);
    } catch (_) {}
  }

  @override
  String? readCookie(String name) {
    try {
      final raw = _document?.cookie ?? '';
      if (raw.isEmpty) return null;
      final prefix = '$name=';
      for (final part in raw.split(';')) {
        final trimmed = part.trim();
        if (trimmed.startsWith(prefix)) {
          return Uri.decodeComponent(trimmed.substring(prefix.length));
        }
      }
    } catch (_) {}
    return null;
  }

  @override
  void writeCookie(
    String name,
    String value, {
    int maxAgeSeconds = 60 * 60 * 24 * 30,
  }) {
    try {
      final encoded = Uri.encodeComponent(value);
      _document?.cookie =
          '$name=$encoded; path=/; max-age=$maxAgeSeconds; SameSite=Lax';
    } catch (_) {}
  }

  @override
  void deleteCookie(String name) {
    try {
      _document?.cookie = '$name=; path=/; max-age=0; SameSite=Lax';
    } catch (_) {}
  }
}
