import 'dart:convert';
import 'dart:io';

import 'session_store.dart';

SessionStore createPlatformSessionStore() {
  if (Platform.environment.containsKey('FLUTTER_TEST')) {
    return InMemorySessionStore();
  }
  return _FileSessionStore();
}

class _FileSessionStore implements SessionStore {
  _FileSessionStore() {
    _loadFromDisk();
  }

  final Map<String, String> _values = {};
  final Map<String, _StoredCookie> _cookies = {};

  File? _resolveFile() {
    try {
      final base = Platform.environment['LOCALAPPDATA'] ??
          Platform.environment['APPDATA'] ??
          Platform.environment['HOME'] ??
          Directory.systemTemp.path;
      final dir = Directory('$base${Platform.pathSeparator}spicecraft_kitchen');
      if (!dir.existsSync()) {
        dir.createSync(recursive: true);
      }
      return File('${dir.path}${Platform.pathSeparator}session_cache.json');
    } catch (_) {
      return null;
    }
  }

  void _loadFromDisk() {
    try {
      final file = _resolveFile();
      if (file == null || !file.existsSync()) return;
      final decoded = jsonDecode(file.readAsStringSync());
      if (decoded is! Map<String, dynamic>) return;

      final values = decoded['values'];
      if (values is Map) {
        for (final entry in values.entries) {
          if (entry.key is String && entry.value is String) {
            _values[entry.key as String] = entry.value as String;
          }
        }
      }

      final cookies = decoded['cookies'];
      if (cookies is Map) {
        final now = DateTime.now().millisecondsSinceEpoch;
        for (final entry in cookies.entries) {
          final key = entry.key;
          final raw = entry.value;
          if (key is String && raw is Map) {
            final value = raw['value'];
            final expiresAt = raw['expiresAt'];
            if (value is String && expiresAt is int && expiresAt > now) {
              _cookies[key] = _StoredCookie(value: value, expiresAt: expiresAt);
            }
          }
        }
      }
    } catch (_) {}
  }

  void _flushToDisk() {
    try {
      final file = _resolveFile();
      if (file == null) return;
      final payload = <String, dynamic>{
        'values': _values,
        'cookies': {
          for (final entry in _cookies.entries)
            entry.key: {
              'value': entry.value.value,
              'expiresAt': entry.value.expiresAt,
            },
        },
      };
      file.writeAsStringSync(jsonEncode(payload));
    } catch (_) {}
  }

  @override
  String? read(String key) => _values[key];

  @override
  void write(String key, String value) {
    _values[key] = value;
    _flushToDisk();
  }

  @override
  void remove(String key) {
    if (_values.remove(key) != null) {
      _flushToDisk();
    }
  }

  @override
  String? readCookie(String name) {
    final stored = _cookies[name];
    if (stored == null) return null;
    if (stored.expiresAt <= DateTime.now().millisecondsSinceEpoch) {
      _cookies.remove(name);
      _flushToDisk();
      return null;
    }
    return stored.value;
  }

  @override
  void writeCookie(
    String name,
    String value, {
    int maxAgeSeconds = 60 * 60 * 24 * 30,
  }) {
    if (maxAgeSeconds <= 0) {
      deleteCookie(name);
      return;
    }
    _cookies[name] = _StoredCookie(
      value: value,
      expiresAt: DateTime.now().millisecondsSinceEpoch + maxAgeSeconds * 1000,
    );
    _flushToDisk();
  }

  @override
  void deleteCookie(String name) {
    if (_cookies.remove(name) != null) {
      _flushToDisk();
    }
  }
}

class _StoredCookie {
  const _StoredCookie({required this.value, required this.expiresAt});

  final String value;
  final int expiresAt;
}
