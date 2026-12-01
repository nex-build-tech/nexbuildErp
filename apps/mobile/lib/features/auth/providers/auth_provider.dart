import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/services/api_client.dart';
import '../../../core/services/location_service.dart';
import '../../../data/models/employee.dart';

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
    this.tenantSlug = 'kings',
    this.apiBaseUrl = 'https://nexbuilderp.com/api/v1',
    this.userId,
    this.username,
    this.fullName,
    this.email,
    this.roleName,
    this.profileCompleted = true,
    this.assignedSiteIds = const [],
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
  final String tenantSlug;
  final String apiBaseUrl;
  final int? userId;
  final String? username;
  final String? fullName;
  final String? email;
  final String? roleName;
  final bool profileCompleted;
  final List<String> assignedSiteIds;

  bool get isLiveErpSession =>
      accessToken != null && accessToken!.trim().isNotEmpty;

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
    bool clearAccessToken = false,
    String? tenantSlug,
    String? apiBaseUrl,
    int? userId,
    String? username,
    String? fullName,
    String? email,
    String? roleName,
    bool? profileCompleted,
    List<String>? assignedSiteIds,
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
      tenantSlug: tenantSlug ?? this.tenantSlug,
      apiBaseUrl: apiBaseUrl ?? this.apiBaseUrl,
      userId: userId ?? this.userId,
      username: username ?? this.username,
      fullName: fullName ?? this.fullName,
      email: email ?? this.email,
      roleName: roleName ?? this.roleName,
      profileCompleted: profileCompleted ?? this.profileCompleted,
      assignedSiteIds: assignedSiteIds ?? this.assignedSiteIds,
    );
  }
}

class AuthNotifier extends Notifier<AuthState> {
  Timer? _countdownTimer;

  static const String validDemoOtp = '123456';
  static const String _prefTokenKey = 'erp_access_token';
  static const String _prefTenantKey = 'erp_tenant_slug';
  static const String _prefBaseUrlKey = 'erp_api_base_url';
  static const String _prefUrlVersionKey = 'erp_api_url_version';
  static const int _currentUrlVersion = 2;

  ErpApiClient get _api => ref.read(apiClientProvider);

  @override
  AuthState build() {
    ref.onDispose(() {
      _countdownTimer?.cancel();
    });
    return AuthState(apiBaseUrl: _api.baseUrl);
  }

  void updateServerUrl(String url) {
    _api.configure(baseUrl: url);
    state = state.copyWith(apiBaseUrl: _api.baseUrl);
  }

  /// Restores a previously saved live ERP session if valid
  Future<bool> restoreSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final urlVersion = prefs.getInt(_prefUrlVersionKey) ?? 1;
      if (urlVersion < _currentUrlVersion) {
        await prefs.remove(_prefBaseUrlKey);
        await prefs.remove(_prefTokenKey);
        await prefs.setInt(_prefUrlVersionKey, _currentUrlVersion);
      }

      final token = prefs.getString(_prefTokenKey);
      final tenant = prefs.getString(_prefTenantKey) ?? 'kings';
      final savedUrl = prefs.getString(_prefBaseUrlKey);

      if (savedUrl != null && savedUrl.isNotEmpty) {
        _api.configure(baseUrl: savedUrl);
      }

      if (token == null || token.isEmpty) {
        state = state.copyWith(apiBaseUrl: _api.baseUrl, tenantSlug: tenant);
        return false;
      }

      _api.configure(accessToken: token, tenantSlug: tenant);
      final meData = await _api.getMe();
      _applyUserPayload(meData, token: token, tenantSlug: tenant);
      return true;
    } catch (_) {
      await _clearPersistedSession();
      _api.configure(clearToken: true);
      return false;
    }
  }

  /// Authenticates against NexBuildERP backend (POST /api/v1/auth/login)
  Future<bool> loginWithErp({
    required String username,
    required String password,
    String tenantSlug = 'kings',
    String? serverUrl,
  }) async {
    if (username.trim().isEmpty || password.isEmpty) {
      state = state.copyWith(
        errorMessage: 'Please enter your username and password.',
      );
      return false;
    }

    state = state.copyWith(isLoading: true, clearError: true);

    try {
      if (serverUrl != null && serverUrl.trim().isNotEmpty) {
        _api.configure(baseUrl: serverUrl);
      }
      final result = await _api.login(
        username: username.trim(),
        password: password,
        tenantSlug: tenantSlug.trim().isEmpty ? 'kings' : tenantSlug.trim(),
      );

      final token = result['accessToken']?.toString();
      if (token == null || token.isEmpty) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: result['message']?.toString() ??
              'Two-factor or incomplete authentication is not supported here.',
        );
        return false;
      }

      _applyUserPayload(
        result,
        token: token,
        tenantSlug: _api.tenantSlug,
      );
      await _persistSession(token, _api.tenantSlug, _api.baseUrl);
      return true;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString(),
      );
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
    required String tenantSlug,
  }) {
    final userMap = payload['user'];
    if (userMap is! Map<String, dynamic>) {
      throw const ApiException('Invalid user payload returned by server.');
    }

    final roleMap = userMap['role'];
    final roleName =
        roleMap is Map<String, dynamic> ? roleMap['name']?.toString() : null;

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
      tenantSlug: tenantSlug,
      apiBaseUrl: _api.baseUrl,
      userId: parsedUserId ?? state.userId,
      username: userMap['username']?.toString(),
      fullName: userMap['fullName']?.toString(),
      email: userMap['email']?.toString(),
      phoneNumber: userMap['phone']?.toString() ?? state.phoneNumber,
      roleName: roleName,
      profileCompleted: isComplete,
      assignedSiteIds: siteIds,
      clearError: true,
    );
  }

  Future<void> _persistSession(
    String token,
    String tenantSlug,
    String baseUrl,
  ) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefTokenKey, token);
      await prefs.setString(_prefTenantKey, tenantSlug);
      await prefs.setString(_prefBaseUrlKey, baseUrl);
      await prefs.setInt(_prefUrlVersionKey, _currentUrlVersion);
    } catch (_) {
      // Ignore persistence errors in test bindings
    }
  }

  Future<void> _clearPersistedSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_prefTokenKey);
      await prefs.remove(_prefTenantKey);
    } catch (_) {
      // Ignore persistence errors in test bindings
    }
  }

  // ── Existing Demo OTP Flow (Preserved for tests & demo mode) ──────────────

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
    );

    // Mock network latency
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
    _api.configure(clearToken: true);
    unawaited(_clearPersistedSession());
    state = AuthState(apiBaseUrl: _api.baseUrl);
  }
}

final authProvider = NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
