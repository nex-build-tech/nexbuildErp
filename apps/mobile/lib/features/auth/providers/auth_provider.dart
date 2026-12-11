import 'dart:async';
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/services/api_client.dart';
import '../../../core/services/device_metadata_service.dart';
import '../../../core/services/location_service.dart';
import '../../../core/services/push_notification_service.dart';
import '../../../core/services/secure_storage_service.dart';
import '../../../data/models/employee.dart';

final secureStorageProvider = Provider<SecureStorageService>((ref) {
  return SecureStorageService();
});

final deviceMetadataProvider = Provider<DeviceMetadataService>((ref) {
  return DeviceMetadataService();
});

final apiClientProvider = Provider<ErpApiClient>((ref) {
  return ErpApiClient();
});

final locationServiceProvider = Provider<LocationService>((ref) {
  return GeolocatorLocationService();
});

class AuthState {
  const AuthState({
    this.phoneNumber,
    this.isLoading = false,
    this.isOtpSent = false,
    this.otpCountdown = 30,
    this.errorMessage,
    this.isAuthenticated = false,
    this.hasCompletedPermissions = false,
    this.accessToken,
    this.refreshToken,
    this.tenantSlug = 'kings',
    this.tenantName = 'TrueShift',
    this.apiBaseUrl = 'https://nexbuilderp.com/api/v1',
    this.userId,
    this.username,
    this.fullName,
    this.email,
    this.roleName,
    this.profileCompleted = true,
    this.assignedSiteIds = const [],
    this.pendingOtpUserId,
    this.pendingOtpUsername,
    this.pendingOtpPhone,
    this.pendingOtpMessage,
    this.pendingMfaChallengeToken,
  });

  final String? phoneNumber;
  final bool isLoading;
  final bool isOtpSent;
  final int otpCountdown;
  final String? errorMessage;
  final bool isAuthenticated;
  final bool hasCompletedPermissions;

  // Live NexBuildERP session fields
  final String? accessToken;
  final String? refreshToken;
  final String tenantSlug;
  final String tenantName;
  final String apiBaseUrl;
  final int? userId;
  final String? username;
  final String? fullName;
  final String? email;
  final String? roleName;
  final bool profileCompleted;
  final List<String> assignedSiteIds;

  // Pending 2-step ERP OTP challenge fields
  final int? pendingOtpUserId;
  final String? pendingOtpUsername;
  final String? pendingOtpPhone;
  final String? pendingOtpMessage;
  final String? pendingMfaChallengeToken;

  bool get isLiveErpSession =>
      accessToken != null && accessToken!.trim().isNotEmpty;

  bool get hasPendingErpOtp => pendingOtpUserId != null;

  Employee toEmployee() {
    return Employee(
      id: (userId ?? 0).toString(),
      name: (fullName != null && fullName!.trim().isNotEmpty)
          ? fullName!.trim()
          : (username ?? 'Staff User'),
      code: username != null ? username!.toUpperCase() : 'STAFF',
      role: roleName ?? 'Site Staff',
      employeeType: EmployeeType.site,
      assignedLocationIds: assignedSiteIds,
      shiftStart: '09:00 AM',
      shiftEnd: '06:00 PM',
      phone: phoneNumber ?? '',
      tenantName: tenantName,
    );
  }

  AuthState copyWith({
    String? phoneNumber,
    bool? isLoading,
    bool? isOtpSent,
    int? otpCountdown,
    String? errorMessage,
    bool clearError = false,
    bool? isAuthenticated,
    bool? hasCompletedPermissions,
    String? accessToken,
    String? refreshToken,
    bool clearAccessToken = false,
    String? tenantSlug,
    String? tenantName,
    String? apiBaseUrl,
    int? userId,
    String? username,
    String? fullName,
    String? email,
    String? roleName,
    bool? profileCompleted,
    List<String>? assignedSiteIds,
    int? pendingOtpUserId,
    String? pendingOtpUsername,
    String? pendingOtpPhone,
    String? pendingOtpMessage,
    String? pendingMfaChallengeToken,
    bool clearPendingOtp = false,
  }) {
    return AuthState(
      phoneNumber: phoneNumber ?? this.phoneNumber,
      isLoading: isLoading ?? this.isLoading,
      isOtpSent: isOtpSent ?? this.isOtpSent,
      otpCountdown: otpCountdown ?? this.otpCountdown,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      isAuthenticated: isAuthenticated ?? this.isAuthenticated,
      hasCompletedPermissions:
          hasCompletedPermissions ?? this.hasCompletedPermissions,
      accessToken: clearAccessToken ? null : (accessToken ?? this.accessToken),
      refreshToken:
          clearAccessToken ? null : (refreshToken ?? this.refreshToken),
      tenantSlug: tenantSlug ?? this.tenantSlug,
      tenantName: tenantName ?? this.tenantName,
      apiBaseUrl: apiBaseUrl ?? this.apiBaseUrl,
      userId: userId ?? this.userId,
      username: username ?? this.username,
      fullName: fullName ?? this.fullName,
      email: email ?? this.email,
      roleName: roleName ?? this.roleName,
      profileCompleted: profileCompleted ?? this.profileCompleted,
      assignedSiteIds: assignedSiteIds ?? this.assignedSiteIds,
      pendingOtpUserId:
          clearPendingOtp ? null : (pendingOtpUserId ?? this.pendingOtpUserId),
      pendingOtpUsername: clearPendingOtp
          ? null
          : (pendingOtpUsername ?? this.pendingOtpUsername),
      pendingOtpPhone:
          clearPendingOtp ? null : (pendingOtpPhone ?? this.pendingOtpPhone),
      pendingOtpMessage: clearPendingOtp
          ? null
          : (pendingOtpMessage ?? this.pendingOtpMessage),
      pendingMfaChallengeToken: clearPendingOtp
          ? null
          : (pendingMfaChallengeToken ?? this.pendingMfaChallengeToken),
    );
  }
}

class AuthNotifier extends Notifier<AuthState> {
  Timer? _countdownTimer;

  static const String validDemoOtp = '123456';
  static const String _prefTokenKey = 'erp_access_token';
  static const String _prefRefreshKey = 'erp_refresh_token';
  static const String _prefTenantKey = 'erp_tenant_slug';
  static const String _prefBaseUrlKey = 'erp_api_base_url';
  static const String _prefPermissionsKey = 'trushift_permissions_done';
  static const String _prefUrlVersionKey = 'erp_api_url_version';
  static const int _currentUrlVersion = 2;

  ErpApiClient get _api => ref.read(apiClientProvider);
  SecureStorageService get _secureStorage => ref.read(secureStorageProvider);

  @override
  AuthState build() {
    _api.onTokensRefreshed = (access, refresh) async {
      await _persistSession(access, refresh, _api.tenantSlug, _api.baseUrl);
      state = state.copyWith(accessToken: access, refreshToken: refresh);
    };
    _api.onSessionExpired = () async {
      await _clearPersistedSession();
      _api.configure(clearToken: true);
      state = AuthState(apiBaseUrl: _api.baseUrl);
    };
    ref.onDispose(() {
      _countdownTimer?.cancel();
    });
    return AuthState(apiBaseUrl: _api.baseUrl);
  }

  void updateServerUrl(String url) {
    _api.configure(baseUrl: url);
    state = state.copyWith(apiBaseUrl: _api.baseUrl);
  }

  /// Restores a previously saved live ERP session if valid (with automatic token refresh).
  Future<bool> restoreSession() async {
    try {
      final isFlutterTest =
          !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');
      final prefs = await SharedPreferences.getInstance().timeout(
        Duration(milliseconds: isFlutterTest ? 100 : 3000),
      );
      final urlVersion = prefs.getInt(_prefUrlVersionKey) ?? 1;
      if (urlVersion < _currentUrlVersion) {
        await prefs.remove(_prefBaseUrlKey);
        await prefs.remove(_prefTokenKey);
        await _secureStorage.delete(_prefTokenKey);
        await _secureStorage.delete(_prefRefreshKey);
        await prefs.setInt(_prefUrlVersionKey, _currentUrlVersion);
      }

      // Migrate any legacy SharedPreferences token into encrypted storage
      final legacyToken = prefs.getString(_prefTokenKey);
      if (legacyToken != null && legacyToken.isNotEmpty) {
        await _secureStorage.write(_prefTokenKey, legacyToken);
        await prefs.remove(_prefTokenKey);
      }

      final token = await _secureStorage.read(_prefTokenKey);
      final refresh = await _secureStorage.read(_prefRefreshKey);
      final tenant =
          (await _secureStorage.read(_prefTenantKey)) ??
              prefs.getString(_prefTenantKey) ??
              'kings';
      final savedUrl = prefs.getString(_prefBaseUrlKey);
      final permsDone = prefs.getBool(_prefPermissionsKey) ?? false;

      if (savedUrl != null && savedUrl.isNotEmpty) {
        _api.configure(baseUrl: savedUrl);
      }

      if (token == null || token.isEmpty) {
        state = state.copyWith(
          apiBaseUrl: _api.baseUrl,
          tenantSlug: tenant,
          hasCompletedPermissions: permsDone,
        );
        return false;
      }

      _api.configure(
        accessToken: token,
        refreshToken: refresh,
        tenantSlug: tenant,
      );
      final meData = await _api.getMe();
      _applyUserPayload(
        meData,
        token: _api.accessToken ?? token,
        refreshToken: _api.refreshToken ?? refresh,
        tenantSlug: tenant,
        permsDone: permsDone,
      );
      unawaited(
        PushNotificationService.instance.syncTokenWithBackend(
          _api,
          ref.read(deviceMetadataProvider),
        ),
      );
      return true;
    } catch (_) {
      await _clearPersistedSession();
      _api.configure(clearToken: true);
      return false;
    }
  }

  /// Authenticates against NexBuildERP backend (POST /api/v1/auth/login).
  /// When tenantSlug is omitted, the backend resolves the user's organization automatically.
  /// Returns true when login is complete OR triggers 2-step OTP (`hasPendingErpOtp == true`).
  Future<bool> loginWithErp({
    required String username,
    required String password,
    String? tenantSlug,
    String? serverUrl,
  }) async {
    if (username.trim().isEmpty || password.isEmpty) {
      state = state.copyWith(
        errorMessage: 'Please enter your username and password.',
      );
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true, clearPendingOtp: true);

    try {
      if (serverUrl != null && serverUrl.trim().isNotEmpty) {
        _api.configure(baseUrl: serverUrl);
      }
      final cleanTenant = (tenantSlug != null && tenantSlug.trim().isNotEmpty)
          ? tenantSlug.trim()
          : null;
      final result = await _api.login(
        username: username.trim(),
        password: password,
        tenantSlug: cleanTenant,
      );

      final token = result['accessToken']?.toString();
      final refresh = result['refreshToken']?.toString();

      // Backend 2-step OTP/MFA challenge
      if ((token == null || token.isEmpty) &&
          (result['requireOtp'] == true || result['require2fa'] == true)) {
        final rawUid = result['userId'];
        final uid =
            rawUid is int ? rawUid : int.tryParse(rawUid?.toString() ?? '');
        if (uid == null) {
          state = state.copyWith(
            isLoading: false,
            errorMessage: 'Invalid verification challenge returned by server.',
          );
          return false;
        }
        final resolvedOtpTenant =
            (result['tenantSlug']?.toString().trim().isNotEmpty == true)
                ? result['tenantSlug'].toString().trim()
                : (_api.tenantSlug.isNotEmpty ? _api.tenantSlug : 'kings');
        state = state.copyWith(
          isLoading: false,
          tenantSlug: resolvedOtpTenant,
          apiBaseUrl: _api.baseUrl,
          pendingOtpUserId: uid,
          pendingOtpUsername: result['username']?.toString() ?? username.trim(),
          pendingOtpPhone: result['phone']?.toString() ?? '',
          pendingOtpMessage: result['message']?.toString() ??
              '6-digit verification code sent to your registered mobile number.',
          pendingMfaChallengeToken: result['mfaChallengeToken']?.toString(),
          otpCountdown: 30,
          clearError: true,
        );
        _startCountdown();
        return true;
      }

      if (token == null || token.isEmpty) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: result['message']?.toString() ??
              'Authentication failed. Please try again.',
        );
        return false;
      }

      final prefs = await SharedPreferences.getInstance();
      final permsDone = prefs.getBool(_prefPermissionsKey) ?? false;

      _applyUserPayload(
        result,
        token: token,
        refreshToken: refresh,
        tenantSlug: _api.tenantSlug,
        permsDone: permsDone,
      );
      await _persistSession(token, refresh, _api.tenantSlug, _api.baseUrl);
      unawaited(
        PushNotificationService.instance.syncTokenWithBackend(
          _api,
          ref.read(deviceMetadataProvider),
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString(),
      );
      return false;
    }
  }

  /// Completes live 2-step ERP OTP / Authenticator verification
  Future<bool> verifyErpOtp(String enteredOtp) async {
    final uid = state.pendingOtpUserId;
    if (uid == null) return verifyOtp(enteredOtp);

    if (enteredOtp.trim().length < 6) {
      state = state.copyWith(
        errorMessage: 'Please enter the 6-digit verification code.',
      );
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    try {
      Map<String, dynamic> result;
      try {
        result = await _api.verifyOtp(
          userId: uid,
          otp: enteredOtp.trim(),
          mfaChallengeToken: state.pendingMfaChallengeToken,
        );
      } on ApiException catch (e) {
        if (e.statusCode == 404) {
          result = await _api.verify2fa(
            userId: uid,
            code: enteredOtp.trim(),
            mfaChallengeToken: state.pendingMfaChallengeToken,
          );
        } else {
          rethrow;
        }
      }

      final token = result['accessToken']?.toString();
      final refresh = result['refreshToken']?.toString();
      if (token == null || token.isEmpty) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: 'Verification succeeded without a session token.',
        );
        return false;
      }

      // Always hydrate full user profile + assignedSites via GET /auth/me if missing
      Map<String, dynamic> fullPayload = result;
      try {
        fullPayload = await _api.getMe();
      } catch (_) {}

      final prefs = await SharedPreferences.getInstance();
      final permsDone = prefs.getBool(_prefPermissionsKey) ?? false;

      _countdownTimer?.cancel();
      _applyUserPayload(
        fullPayload,
        token: token,
        refreshToken: refresh,
        tenantSlug: _api.tenantSlug,
        permsDone: permsDone,
      );
      await _persistSession(token, refresh, _api.tenantSlug, _api.baseUrl);
      unawaited(
        PushNotificationService.instance.syncTokenWithBackend(
          _api,
          ref.read(deviceMetadataProvider),
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString(),
      );
      return false;
    }
  }

  Future<bool> resendErpOtp() async {
    final uid = state.pendingOtpUserId;
    if (uid == null) return resendOtp();
    if (state.isLoading || state.otpCountdown > 0) return false;

    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final res = await _api.resendOtp(
        uid,
        mfaChallengeToken: state.pendingMfaChallengeToken,
      );
      state = state.copyWith(
        isLoading: false,
        otpCountdown: 30,
        pendingOtpMessage: res['message']?.toString(),
        clearError: true,
      );
      _startCountdown();
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
      return false;
    }
  }

  /// Submits compulsory first-login profile completion (PATCH /api/v1/auth/profile)
  Future<bool> completeProfileSetup({
    required String fullName,
    required String phone,
    required String email,
  }) async {
    if (fullName.trim().length < 2) {
      state = state.copyWith(
        errorMessage: 'Full name must be at least 2 characters.',
      );
      return false;
    }
    if (phone.trim().length < 8) {
      state = state.copyWith(
        errorMessage: 'Please enter a valid contact phone number.',
      );
      return false;
    }
    if (!email.trim().contains('@')) {
      state = state.copyWith(
        errorMessage: 'Please enter a valid work email address.',
      );
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final updated = await _api.updateProfile(
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
      );
      _applyUserPayload(
        updated,
        token: state.accessToken,
        refreshToken: state.refreshToken,
        tenantSlug: state.tenantSlug,
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString(),
      );
      return false;
    }
  }

  void _applyUserPayload(
    Map<String, dynamic> payload, {
    String? token,
    String? refreshToken,
    required String tenantSlug,
    bool? permsDone,
  }) {
    final userMap = payload['user'];
    if (userMap is! Map<String, dynamic>) {
      throw const ApiException('Invalid user payload returned by server.');
    }

    final roleMap = userMap['role'];
    final roleName =
        roleMap is Map<String, dynamic> ? roleMap['name']?.toString() : null;

    final tenantMap = payload['tenant'];
    final rawTenant = tenantMap is Map<String, dynamic>
        ? (tenantMap['name']?.toString() ?? state.tenantName)
        : state.tenantName;
    final cleanTenant = rawTenant.trim();
    final tenantName = cleanTenant.isEmpty ||
            cleanTenant.toLowerCase().contains('nexbuild') ||
            cleanTenant.toLowerCase() == 'trushift'
        ? 'TrueShift'
        : cleanTenant;

    final rawAssigned = userMap['assignedSites'];
    final siteIds = <String>[];
    if (rawAssigned is List) {
      for (final s in rawAssigned) {
        if (s is Map<String, dynamic> && s['id'] != null) {
          siteIds.add(s['id'].toString());
        }
      }
    }

    final rawId = userMap['id'];
    final parsedUserId =
        rawId is int ? rawId : int.tryParse(rawId?.toString() ?? '');

    final isComplete = userMap['profileCompleted'] == true;

    state = state.copyWith(
      isLoading: false,
      isAuthenticated: true,
      accessToken: token ?? state.accessToken,
      refreshToken: refreshToken ?? state.refreshToken,
      tenantSlug: tenantSlug,
      tenantName: tenantName,
      apiBaseUrl: _api.baseUrl,
      userId: parsedUserId ?? state.userId,
      username: userMap['username']?.toString(),
      fullName: userMap['fullName']?.toString(),
      email: userMap['email']?.toString(),
      phoneNumber: userMap['phone']?.toString() ?? state.phoneNumber,
      roleName: roleName,
      profileCompleted: isComplete,
      assignedSiteIds: siteIds,
      hasCompletedPermissions: permsDone ?? state.hasCompletedPermissions,
      clearPendingOtp: true,
      clearError: true,
    );
  }

  Future<void> _persistSession(
    String token,
    String? refreshToken,
    String tenantSlug,
    String baseUrl,
  ) async {
    try {
      await _secureStorage.write(_prefTokenKey, token);
      if (refreshToken != null && refreshToken.isNotEmpty) {
        await _secureStorage.write(_prefRefreshKey, refreshToken);
      }
      await _secureStorage.write(_prefTenantKey, tenantSlug);

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefTenantKey, tenantSlug);
      await prefs.setString(_prefBaseUrlKey, baseUrl);
      await prefs.setInt(_prefUrlVersionKey, _currentUrlVersion);
    } catch (_) {
      // Ignore persistence errors in test bindings
    }
  }

  Future<void> _clearPersistedSession() async {
    try {
      await _secureStorage.delete(_prefTokenKey);
      await _secureStorage.delete(_prefRefreshKey);
      await _secureStorage.delete(_prefTenantKey);

      final isFlutterTest =
          !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');
      final prefs = await SharedPreferences.getInstance().timeout(
        Duration(milliseconds: isFlutterTest ? 100 : 2000),
      );
      await prefs.remove(_prefTokenKey);
      await prefs.remove(_prefTenantKey);
    } catch (_) {}
  }

  // ── Existing Demo OTP Flow (Preserved for debug & widget tests) ──────────

  Future<bool> sendOtp(String rawPhone) async {
    final cleanPhone = rawPhone.replaceAll(RegExp(r'\s+'), '');
    if (cleanPhone.length != 10 || !RegExp(r'^[0-9]+$').hasMatch(cleanPhone)) {
      state = state.copyWith(
        errorMessage: 'Please enter a valid 10-digit mobile number',
      );
      return false;
    }

    state = state.copyWith(
      isLoading: true,
      clearError: true,
      clearPendingOtp: true,
    );

    await Future<void>.delayed(const Duration(milliseconds: 600));

    state = state.copyWith(
      isLoading: false,
      isOtpSent: true,
      phoneNumber: cleanPhone,
      otpCountdown: 30,
      clearError: true,
    );

    _startCountdown();
    return true;
  }

  void _startCountdown() {
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (state.otpCountdown > 1) {
        state = state.copyWith(otpCountdown: state.otpCountdown - 1);
      } else {
        timer.cancel();
        state = state.copyWith(otpCountdown: 0);
      }
    });
  }

  Future<bool> resendOtp() async {
    if (state.isLoading || state.otpCountdown > 0) return false;

    state = state.copyWith(isLoading: true, clearError: true);
    await Future<void>.delayed(const Duration(milliseconds: 400));
    state = state.copyWith(
      isLoading: false,
      otpCountdown: 30,
      clearError: true,
    );
    _startCountdown();
    return true;
  }

  Future<bool> verifyOtp(String enteredOtp) async {
    if (enteredOtp.length != 6) {
      state = state.copyWith(
        errorMessage: 'Please enter all 6 digits',
      );
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    await Future<void>.delayed(const Duration(milliseconds: 600));

    if (enteredOtp == validDemoOtp) {
      _countdownTimer?.cancel();
      state = state.copyWith(
        isLoading: false,
        isAuthenticated: true,
        profileCompleted: true,
        clearAccessToken: true,
        clearError: true,
      );
      return true;
    } else {
      state = state.copyWith(
        isLoading: false,
        errorMessage: 'Invalid OTP. Use 123456 to continue.',
      );
      return false;
    }
  }

  void completePermissions() {
    state = state.copyWith(hasCompletedPermissions: true);
    unawaited(() async {
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setBool(_prefPermissionsKey, true);
      } catch (_) {}
    }());
  }

  void resetError() {
    if (state.errorMessage != null) {
      state = state.copyWith(clearError: true);
    }
  }

  void authenticateForDemo() {
    _countdownTimer?.cancel();
    state = state.copyWith(
      isAuthenticated: true,
      hasCompletedPermissions: true,
      profileCompleted: true,
      phoneNumber: '9876543210',
    );
  }

  void logout() {
    _countdownTimer?.cancel();
    unawaited(PushNotificationService.instance.removeTokenFromBackend(_api));
    unawaited(_api.logoutServer());
    _api.configure(clearToken: true, tenantSlug: 'kings');
    unawaited(_clearPersistedSession());
    state = AuthState(apiBaseUrl: _api.baseUrl);
  }

  Future<({bool ok, String message})> requestAccountDeletion({
    String? reason,
  }) async {
    try {
      String message =
          'Account deactivated. Deletion request sent to administrator.';
      if (state.isLiveErpSession) {
        final response = await _api.requestAccountDeletion(reason: reason);
        final serverMsg = response['message']?.toString().trim();
        if (serverMsg != null && serverMsg.isNotEmpty) {
          message = serverMsg;
        }
      }
      _countdownTimer?.cancel();
      _api.configure(clearToken: true, tenantSlug: 'kings');
      unawaited(_clearPersistedSession());
      state = AuthState(apiBaseUrl: _api.baseUrl);
      return (ok: true, message: message);
    } on ApiException catch (e) {
      return (ok: false, message: e.message);
    } catch (e) {
      return (
        ok: false,
        message: 'Unable to submit account deletion request ($e).',
      );
    }
  }
}

final authProvider = NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
