import 'dart:async';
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
                defaultValue: 'https://nexbuilderp.com/api/v1',
              ),
        ),
        _tenantSlug = tenantSlug.trim();

  final http.Client _client;
  String _baseUrl;
  String _tenantSlug;
  String? _accessToken;
  String? _refreshToken;
  Completer<bool>? _refreshCompleter;

  Future<void> Function(String accessToken, String refreshToken)?
      onTokensRefreshed;
  Future<void> Function()? onSessionExpired;

  String get baseUrl => _baseUrl;
  String get tenantSlug => _tenantSlug;
  String? get accessToken => _accessToken;
  String? get refreshToken => _refreshToken;
  bool get hasAccessToken => _accessToken != null && _accessToken!.isNotEmpty;

  static String _normalizeBaseUrl(String raw) {
    final trimmed = raw.trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.endsWith('/api/v1')) return trimmed;
    return '$trimmed/api/v1';
  }

  void configure({
    String? baseUrl,
    String? tenantSlug,
    String? accessToken,
    String? refreshToken,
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
      _refreshToken = null;
    } else {
      if (accessToken != null) {
        _accessToken = accessToken;
      }
      if (refreshToken != null) {
        _refreshToken = refreshToken;
      }
    }
  }

  Map<String, String> _headers({
    bool includeAuth = true,
    bool includeTenant = true,
  }) {
    return {
      'Content-Type': 'application/json',
      if (includeTenant && _tenantSlug.isNotEmpty) 'X-Tenant': _tenantSlug,
      if (includeAuth && _accessToken != null && _accessToken!.isNotEmpty)
        'Authorization': 'Bearer $_accessToken',
    };
  }

  Future<dynamic> _requestRaw(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool includeAuth = true,
    bool includeTenant = true,
    bool allowRefreshRetry = true,
  }) async {
    final uri = Uri.parse('$_baseUrl$path');
    final headers = _headers(
      includeAuth: includeAuth,
      includeTenant: includeTenant,
    );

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
              .timeout(const Duration(seconds: 30));
          break;
        case 'PATCH':
          response = await _client
              .patch(uri, headers: headers, body: jsonEncode(body ?? const {}))
              .timeout(const Duration(seconds: 15));
          break;
        case 'DELETE':
          response = await _client
              .delete(uri, headers: headers)
              .timeout(const Duration(seconds: 15));
          break;
        default:
          throw ApiException('Unsupported HTTP method: $method');
      }
    } on ApiException {
      rethrow;
    } catch (e) {
      throw ApiException(
        'Cannot reach TrueShift server. Please check your connection ($e).',
      );
    }

    if (response.statusCode == 401 &&
        includeAuth &&
        allowRefreshRetry &&
        _refreshToken != null &&
        _refreshToken!.isNotEmpty) {
      final refreshed = await _tryRefreshTokens();
      if (refreshed) {
        return _requestRaw(
          method,
          path,
          body: body,
          includeAuth: includeAuth,
          allowRefreshRetry: false,
        );
      } else {
        await onSessionExpired?.call();
      }
    }

    dynamic decoded;
    if (response.body.isNotEmpty) {
      try {
        decoded = jsonDecode(response.body);
      } catch (_) {}
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      String msg = 'Request failed (${response.statusCode})';
      if (decoded is Map<String, dynamic>) {
        final errObj = decoded['error'];
        final rawMsg =
            (errObj is Map<String, dynamic> ? errObj['message'] : null) ??
                decoded['message'];
        if (rawMsg is List) {
          msg = rawMsg.join(', ');
        } else if (rawMsg != null) {
          msg = rawMsg.toString();
        }
      }
      throw ApiException(msg, statusCode: response.statusCode);
    }

    if (decoded is Map<String, dynamic> && decoded.containsKey('data')) {
      return decoded['data'];
    }
    return decoded ?? <String, dynamic>{};
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool includeAuth = true,
    bool includeTenant = true,
  }) async {
    final result = await _requestRaw(
      method,
      path,
      body: body,
      includeAuth: includeAuth,
      includeTenant: includeTenant,
    );
    if (result is Map<String, dynamic>) {
      return result;
    }
    return {'items': result};
  }

  Future<List<dynamic>> _requestList(String method, String path) async {
    final result = await _requestRaw(method, path);
    if (result is List) return result;
    if (result is Map<String, dynamic> && result['items'] is List) {
      return result['items'] as List<dynamic>;
    }
    return const [];
  }

  Future<bool> _tryRefreshTokens() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }
    final completer = Completer<bool>();
    _refreshCompleter = completer;

    try {
      final currentRefresh = _refreshToken;
      if (currentRefresh == null || currentRefresh.isEmpty) {
        completer.complete(false);
        return false;
      }

      final uri = Uri.parse('$_baseUrl/auth/refresh');
      final response = await _client
          .post(
            uri,
            headers: {
              'Content-Type': 'application/json',
              'X-Tenant': _tenantSlug,
            },
            body: jsonEncode({'refreshToken': currentRefresh}),
          )
          .timeout(const Duration(seconds: 12));

      if (response.statusCode < 200 || response.statusCode >= 300) {
        completer.complete(false);
        return false;
      }

      final parsed = jsonDecode(response.body);
      final data =
          parsed is Map<String, dynamic> && parsed['data'] is Map<String, dynamic>
              ? parsed['data'] as Map<String, dynamic>
              : (parsed is Map<String, dynamic> ? parsed : const <String, dynamic>{});

      final newAccess = data['accessToken']?.toString();
      final newRefresh = data['refreshToken']?.toString() ?? currentRefresh;
      if (newAccess == null || newAccess.isEmpty) {
        completer.complete(false);
        return false;
      }

      _accessToken = newAccess;
      _refreshToken = newRefresh;
      await onTokensRefreshed?.call(newAccess, newRefresh);
      completer.complete(true);
      return true;
    } catch (_) {
      completer.complete(false);
      return false;
    } finally {
      _refreshCompleter = null;
    }
  }

  // ── AUTH ENDPOINTS ────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> login({
    required String username,
    required String password,
    String? tenantSlug,
    String? otpCode,
  }) async {
    final explicitTenant = tenantSlug?.trim();
    final hasExplicitTenant =
        explicitTenant != null && explicitTenant.isNotEmpty;
    if (hasExplicitTenant) {
      _tenantSlug = explicitTenant;
    }
    final data = await _request(
      'POST',
      '/auth/login',
      includeAuth: false,
      includeTenant: hasExplicitTenant,
      body: {
        'username': username.trim(),
        'password': password,
        'clientType': 'mobile',
        if (hasExplicitTenant) 'tenantSlug': explicitTenant,
        if (otpCode != null && otpCode.trim().isNotEmpty)
          'otpCode': otpCode.trim(),
      },
    );
    _captureTokensFromPayload(data);
    return data;
  }

  Future<Map<String, dynamic>> verifyOtp({
    required int userId,
    required String otp,
    String? mfaChallengeToken,
  }) async {
    final data = await _request(
      'POST',
      '/auth/otp/verify',
      includeAuth: false,
      body: {
        'userId': userId,
        'otp': otp.trim(),
        if (mfaChallengeToken != null && mfaChallengeToken.trim().isNotEmpty)
          'mfaChallengeToken': mfaChallengeToken.trim(),
      },
    );
    _captureTokensFromPayload(data);
    return data;
  }

  Future<Map<String, dynamic>> verify2fa({
    required int userId,
    required String code,
    String? mfaChallengeToken,
  }) async {
    final data = await _request(
      'POST',
      '/auth/2fa/verify',
      includeAuth: false,
      body: {
        'userId': userId,
        'code': code.trim(),
        if (mfaChallengeToken != null && mfaChallengeToken.trim().isNotEmpty)
          'mfaChallengeToken': mfaChallengeToken.trim(),
      },
    );
    _captureTokensFromPayload(data);
    return data;
  }

  Future<Map<String, dynamic>> resendOtp(
    int userId, {
    String? mfaChallengeToken,
  }) {
    return _request(
      'POST',
      '/auth/otp/resend',
      includeAuth: false,
      body: {
        'userId': userId,
        if (mfaChallengeToken != null && mfaChallengeToken.trim().isNotEmpty)
          'mfaChallengeToken': mfaChallengeToken.trim(),
      },
    );
  }

  void _captureTokensFromPayload(Map<String, dynamic> data) {
    final token = data['accessToken']?.toString();
    final refresh = data['refreshToken']?.toString();
    if (token != null && token.isNotEmpty) {
      _accessToken = token;
    }
    if (refresh != null && refresh.isNotEmpty) {
      _refreshToken = refresh;
    }
    final directSlug = data['tenantSlug']?.toString().trim();
    final tenantObj = data['tenant'];
    final nestedSlug = tenantObj is Map<String, dynamic>
        ? tenantObj['slug']?.toString().trim()
        : null;
    final resolvedSlug =
        (nestedSlug != null && nestedSlug.isNotEmpty) ? nestedSlug : directSlug;
    if (resolvedSlug != null && resolvedSlug.isNotEmpty) {
      _tenantSlug = resolvedSlug;
    }
  }

  Future<Map<String, dynamic>> getMe() => _request('GET', '/auth/me');

  Future<void> logoutServer() async {
    if (!hasAccessToken) return;
    try {
      await _request('POST', '/auth/logout');
    } catch (_) {}
  }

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

  // ── TRUSHIFT ATTENDANCE ENDPOINTS ─────────────────────────────────────────

  Future<Map<String, dynamic>> getAssignedSites() =>
      _request('GET', '/trushift/assigned-sites');

  Future<Map<String, dynamic>> getLogs({
    String? month,
    int? siteId,
    int? userId,
    int limit = 200,
  }) {
    final queryParams = <String, String>{'limit': '$limit'};
    if (month != null && month.isNotEmpty) queryParams['month'] = month;
    if (siteId != null) queryParams['siteId'] = '$siteId';
    if (userId != null) queryParams['userId'] = '$userId';
    final qs = Uri(queryParameters: queryParams).query;
    return _request('GET', '/trushift/logs?$qs');
  }

  Future<Map<String, dynamic>> getMySummary(String monthKey) =>
      _request('GET', '/trushift/my-summary?month=${Uri.encodeQueryComponent(monthKey)}');

  Future<Map<String, dynamic>> punchAttendance({
    required int siteId,
    required double latitude,
    required double longitude,
    required String punchType,
    required String photoDataUrl,
    String? remarks,
    double? gpsAccuracyMeters,
    DateTime? gpsCapturedAt,
    bool? isMockLocation,
    bool? livenessVerified,
    String? clientRequestId,
    String? syncSource,
    String? deviceId,
    String? appVersion,
    String? overrideRequestUuid,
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
        if (gpsAccuracyMeters != null) 'gpsAccuracyMeters': gpsAccuracyMeters,
        if (gpsCapturedAt != null)
          'gpsCapturedAt': gpsCapturedAt.toUtc().toIso8601String(),
        if (isMockLocation != null) 'isMockLocation': isMockLocation,
        if (livenessVerified != null) 'livenessVerified': livenessVerified,
        if (clientRequestId != null && clientRequestId.isNotEmpty)
          'clientRequestId': clientRequestId,
        if (syncSource != null && syncSource.isNotEmpty)
          'syncSource': syncSource,
        if (deviceId != null && deviceId.isNotEmpty) 'deviceId': deviceId,
        if (appVersion != null && appVersion.isNotEmpty)
          'appVersion': appVersion,
        if (overrideRequestUuid != null && overrideRequestUuid.isNotEmpty)
          'overrideRequestUuid': overrideRequestUuid,
      },
    );
  }

  // ── REGULARIZATIONS, OVERRIDES & LEAVES ───────────────────────────────────

  Future<List<dynamic>> getRegularizations() =>
      _requestList('GET', '/trushift/regularizations');

  Future<Map<String, dynamic>> createRegularization({
    required int siteId,
    required String attendanceDate,
    String? requestedInTime,
    String? requestedOutTime,
    required String reason,
    String? remarks,
  }) {
    return _request(
      'POST',
      '/trushift/regularizations',
      body: {
        'siteId': siteId,
        'attendanceDate': attendanceDate,
        if (requestedInTime != null && requestedInTime.isNotEmpty)
          'requestedInTime': requestedInTime,
        if (requestedOutTime != null && requestedOutTime.isNotEmpty)
          'requestedOutTime': requestedOutTime,
        'reason': reason,
        if (remarks != null && remarks.trim().isNotEmpty)
          'remarks': remarks.trim(),
      },
    );
  }

  Future<List<dynamic>> getOverrideRequests() =>
      _requestList('GET', '/trushift/override-requests');

  Future<Map<String, dynamic>> createOverrideRequest({
    required int siteId,
    required String punchType,
    required double latitude,
    required double longitude,
    double? gpsAccuracyMeters,
    required String reason,
  }) {
    return _request(
      'POST',
      '/trushift/override-requests',
      body: {
        'siteId': siteId,
        'punchType': punchType,
        'latitude': latitude,
        'longitude': longitude,
        if (gpsAccuracyMeters != null) 'gpsAccuracyMeters': gpsAccuracyMeters,
        'reason': reason,
      },
    );
  }

  Future<List<dynamic>> getLeaveBalances({int? year}) {
    final suffix = year != null ? '?year=$year' : '';
    return _requestList('GET', '/trushift/leave-balances$suffix');
  }

  Future<List<dynamic>> getLeaveRequests() =>
      _requestList('GET', '/trushift/leaves');

  Future<Map<String, dynamic>> createLeaveRequest({
    required int leaveTypeId,
    required String fromDate,
    required String toDate,
    String? halfDayPart,
    required String reason,
  }) {
    return _request(
      'POST',
      '/trushift/leaves',
      body: {
        'leaveTypeId': leaveTypeId,
        'fromDate': fromDate,
        'toDate': toDate,
        if (halfDayPart != null && halfDayPart.isNotEmpty)
          'halfDayPart': halfDayPart,
        'reason': reason,
      },
    );
  }

  // ── FCM TOKENS ────────────────────────────────────────────────────────────

  Future<void> registerFcmToken({
    required String token,
    required String platform,
    String? deviceId,
    String? appVersion,
  }) async {
    await _request(
      'POST',
      '/notifications/fcm-token',
      body: {
        'token': token,
        'platform': platform,
        if (deviceId != null) 'deviceId': deviceId,
        if (appVersion != null) 'appVersion': appVersion,
      },
    );
  }

  Future<void> unregisterFcmToken({String? token}) async {
    final suffix = token != null && token.isNotEmpty
        ? '?token=${Uri.encodeQueryComponent(token)}'
        : '';
    await _request('DELETE', '/notifications/fcm-token$suffix');
  }

  // ── ACCOUNT DELETION ──────────────────────────────────────────────────────

  Future<Map<String, dynamic>> requestAccountDeletion({String? reason}) {
    final trimmed = reason?.trim();
    return _request(
      'POST',
      '/trushift/account-deletion-request',
      body: {
        if (trimmed != null && trimmed.isNotEmpty) 'reason': trimmed,
      },
    );
  }
}
