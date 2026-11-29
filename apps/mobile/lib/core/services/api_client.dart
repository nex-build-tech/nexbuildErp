import 'dart:convert';
import 'package:http/http.dart' as http;

class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class ErpApiClient {
  ErpApiClient({
    http.Client? httpClient,
    String? baseUrl,
    String tenantSlug = 'kings',
  })  : _client = httpClient ?? http.Client(),
        _baseUrl = _normalizeBaseUrl(
          baseUrl ??
              const String.fromEnvironment(
                'API_BASE_URL',
                defaultValue: 'https://dazclothess.com/api/v1',
              ),
        ),
        _tenantSlug = tenantSlug.trim();

  final http.Client _client;
  String _baseUrl;
  String _tenantSlug;
  String? _accessToken;

  String get baseUrl => _baseUrl;
  String get tenantSlug => _tenantSlug;
  String? get accessToken => _accessToken;

  static String _normalizeBaseUrl(String raw) {
    final trimmed = raw.trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.endsWith('/api/v1')) return trimmed;
    return '$trimmed/api/v1';
  }

  void configure({
    String? baseUrl,
    String? tenantSlug,
    String? accessToken,
    bool clearToken = false,
  }) {
    if (baseUrl != null && baseUrl.trim().isNotEmpty) {
      _baseUrl = _normalizeBaseUrl(baseUrl);
    }
    if (tenantSlug != null && tenantSlug.trim().isNotEmpty) {
      _tenantSlug = tenantSlug.trim();
    }
    if (clearToken) {
      _accessToken = null;
    } else if (accessToken != null) {
      _accessToken = accessToken;
    }
  }

  Map<String, String> _headers({bool includeAuth = true}) {
    return {
      'Content-Type': 'application/json',
      'X-Tenant': _tenantSlug,
      if (includeAuth && _accessToken != null && _accessToken!.isNotEmpty)
        'Authorization': 'Bearer $_accessToken',
    };
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('$_baseUrl$path');
    final headers = _headers(includeAuth: includeAuth);

    late final http.Response response;
    try {
      switch (method) {
        case 'GET':
          response = await _client
              .get(uri, headers: headers)
              .timeout(const Duration(seconds: 15));
          break;
        case 'POST':
          response = await _client
              .post(uri, headers: headers, body: jsonEncode(body ?? const {}))
              .timeout(const Duration(seconds: 25));
          break;
        case 'PATCH':
          response = await _client
              .patch(uri, headers: headers, body: jsonEncode(body ?? const {}))
              .timeout(const Duration(seconds: 15));
          break;
        default:
          throw ApiException('Unsupported HTTP method: $method');
      }
    } on ApiException {
      rethrow;
    } catch (e) {
      throw ApiException(
        'Cannot reach NexBuildERP server at $_baseUrl. Please check your connection ($e).',
      );
    }

    Map<String, dynamic> decoded = {};
    if (response.body.isNotEmpty) {
      try {
        final parsed = jsonDecode(response.body);
        if (parsed is Map<String, dynamic>) {
          decoded = parsed;
        }
      } catch (_) {
        // Ignore non-JSON error body
      }
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      final errObj = decoded['error'];
      final rawMsg = (errObj is Map<String, dynamic> ? errObj['message'] : null) ??
          decoded['message'];
      final msg = rawMsg is List
          ? rawMsg.join(', ')
          : (rawMsg?.toString() ?? 'Request failed (${response.statusCode})');
      throw ApiException(msg, statusCode: response.statusCode);
    }

    final data = decoded['data'];
    if (data is Map<String, dynamic>) {
      return data;
    }
    return decoded;
  }

  Future<Map<String, dynamic>> login({
    required String username,
    required String password,
    String? tenantSlug,
  }) async {
    if (tenantSlug != null && tenantSlug.trim().isNotEmpty) {
      _tenantSlug = tenantSlug.trim();
    }
    final data = await _request(
      'POST',
      '/auth/login',
      includeAuth: false,
      body: {
        'username': username.trim(),
        'password': password,
        'tenantSlug': _tenantSlug,
      },
    );
    final token = data['accessToken']?.toString();
    if (token != null && token.isNotEmpty) {
      _accessToken = token;
    }
    return data;
  }

  Future<Map<String, dynamic>> getMe() => _request('GET', '/auth/me');

  Future<Map<String, dynamic>> updateProfile({
    required String fullName,
    required String phone,
    required String email,
  }) {
    return _request(
      'PATCH',
      '/auth/profile',
      body: {
        'fullName': fullName.trim(),
        'phone': phone.trim(),
        'email': email.trim(),
      },
    );
  }

  Future<Map<String, dynamic>> getAssignedSites() =>
      _request('GET', '/trushift/assigned-sites');

  Future<Map<String, dynamic>> getLogs() => _request('GET', '/trushift/logs');

  Future<Map<String, dynamic>> punchAttendance({
    required int siteId,
    required double latitude,
    required double longitude,
    required String punchType,
    required String photoDataUrl,
    String? remarks,
  }) {
    return _request(
      'POST',
      '/trushift/attendance',
      body: {
        'siteId': siteId,
        'latitude': latitude,
        'longitude': longitude,
        'punchType': punchType,
        'photoDataUrl': photoDataUrl,
        if (remarks != null && remarks.trim().isNotEmpty)
          'remarks': remarks.trim(),
      },
    );
  }
}
