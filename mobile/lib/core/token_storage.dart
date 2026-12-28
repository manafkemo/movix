import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class TokenStorage {
  static const _tokenKey = 'movix_driver_access_token';
  static String? _inMemoryFallback;
  final FlutterSecureStorage _storage;

  const TokenStorage([this._storage = const FlutterSecureStorage()]);

  Future<String?> readToken() async {
    try {
      return await _storage.read(key: _tokenKey) ?? _inMemoryFallback;
    } catch (_) {
      return _inMemoryFallback;
    }
  }

  Future<void> writeToken(String token) async {
    _inMemoryFallback = token;
    try {
      await _storage.write(key: _tokenKey, value: token);
    } catch (_) {
      // Fallback to in-memory token when Web Crypto / secure storage is unavailable.
    }
  }

  Future<void> clearToken() async {
    _inMemoryFallback = null;
    try {
      await _storage.delete(key: _tokenKey);
    } catch (_) {
      // Ignore clear errors on fallback storage.
    }
  }
}
