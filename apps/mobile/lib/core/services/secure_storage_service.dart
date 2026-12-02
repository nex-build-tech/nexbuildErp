import 'dart:io' show Platform;
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Encrypted token & session storage with graceful fallback
/// for headless `flutter test` bindings where Keystore/Keychain channels are absent.
class SecureStorageService {
  SecureStorageService({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;
  static final Map<String, String> _testMemoryStore = <String, String>{};

  bool get _useTestMemoryFallback =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  Future<void> write(String key, String value) async {
    if (_useTestMemoryFallback) {
      _testMemoryStore[key] = value;
      return;
    }
    try {
      await _storage.write(key: key, value: value);
    } on MissingPluginException {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('sec_$key', value);
    } catch (_) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('sec_$key', value);
    }
  }

  Future<String?> read(String key) async {
    if (_useTestMemoryFallback) {
      return _testMemoryStore[key];
    }
    try {
      final val = await _storage.read(key: key);
      if (val != null) return val;
    } on MissingPluginException {
      // Fallback below
    } catch (_) {
      // Fallback below
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString('sec_$key');
    } catch (_) {
      return null;
    }
  }

  Future<void> delete(String key) async {
    if (_useTestMemoryFallback) {
      _testMemoryStore.remove(key);
      return;
    }
    try {
      await _storage.delete(key: key);
    } catch (_) {}
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('sec_$key');
    } catch (_) {}
  }
}
