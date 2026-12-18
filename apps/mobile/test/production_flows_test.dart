import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:trueshift/core/services/api_client.dart';
import 'package:trueshift/core/services/location_service.dart';
import 'package:trueshift/data/models/employee.dart';
import 'package:trueshift/data/models/work_location.dart';
import 'package:trueshift/data/repositories/api_attendance_repository.dart';
import 'package:trueshift/features/auth/presentation/login_screen.dart';
import 'package:trueshift/features/auth/providers/auth_provider.dart';
import 'package:trueshift/features/home/providers/home_dashboard_provider.dart';
import 'package:trueshift/features/profile/providers/profile_provider.dart';
import 'package:trueshift/features/punch/providers/punch_provider.dart';
import 'package:trueshift/features/punch/services/camera_service.dart';
import 'package:trueshift/features/punch/services/face_liveness_service.dart';

Future<Uint8List> _solidPng(Color color) async {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder, const ui.Rect.fromLTWH(0, 0, 64, 64));
  canvas.drawRect(
    const ui.Rect.fromLTWH(0, 0, 64, 64),
    Paint()..color = color,
  );
  final picture = recorder.endRecording();
  final image = await picture.toImage(64, 64);
  final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  return byteData!.buffer.asUint8List();
}

class _StubLocationService implements LocationService {
  _StubLocationService(this.result);
  final LocationResult result;

  @override
  Future<LocationResult> getCurrentLocation() async => result;
}

class _StubCameraService implements CameraService {
  _StubCameraService(this.bytes);
  final Uint8List bytes;
  bool _init = true;

  @override
  bool get isInitialized => _init;

  @override
  Future<void> initialize() async => _init = true;

  @override
  Future<String> takePicture() async => 'stub://selfie.png';

  @override
  Future<Uint8List?> takePictureBytes() async => bytes;

  @override
  Future<void> dispose() async => _init = false;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('FaceLivenessService quality checks', () {
    test('rejects covered/pitch-black photo bytes', () async {
      final blackBytes = await _solidPng(const Color(0xFF020202));
      final svc = FaceLivenessService();
      final res = await svc.validateCapturedBytes(blackBytes);
      expect(res.valid, isFalse);
      expect(res.failureReason, contains('too dark'));
      await svc.dispose();
    });

    test('rejects overexposed/pure-white photo bytes', () async {
      final whiteBytes = await _solidPng(const Color(0xFFFFFFFF));
      final svc = FaceLivenessService();
      final res = await svc.validateCapturedBytes(whiteBytes);
      expect(res.valid, isFalse);
      expect(res.failureReason, contains('overexposed'));
      await svc.dispose();
    });

    test('accepts well-lit mid-tone frame gracefully when ML Kit is absent',
        () async {
      final midBytes = await _solidPng(const Color(0xFF64748B));
      final svc = FaceLivenessService();
      final res = await svc.validateCapturedBytes(midBytes);
      expect(res.valid, isTrue);
      await svc.dispose();
    });
  });

  group('ErpApiClient 2-step OTP & single-flight token refresh', () {
    test('login returns requireOtp challenge and verifyOtp stores tokens',
        () async {
      final mockHttp = MockClient((req) async {
        if (req.url.path.endsWith('/auth/login')) {
          return http.Response(
            jsonEncode({
              'requireOtp': true,
              'userId': 42,
              'username': 'sitemgr',
              'phone': '+91 98200 11111',
              'message': 'OTP sent',
            }),
            200,
          );
        }
        if (req.url.path.endsWith('/auth/otp/verify')) {
          final body = jsonDecode(req.body) as Map<String, dynamic>;
          expect(body['userId'], 42);
          expect(body['otp'], '123456');
          return http.Response(
            jsonEncode({
              'accessToken': 'jwt-access-1',
              'refreshToken': 'jwt-refresh-1',
              'user': {'id': 42, 'username': 'sitemgr', 'profileCompleted': true},
            }),
            200,
          );
        }
        return http.Response('Not found', 404);
      });

      final client = ErpApiClient(
        httpClient: mockHttp,
        baseUrl: 'https://nexbuilderp.com/api/v1',
        tenantSlug: 'kings',
      );
      final loginRes = await client.login(username: 'sitemgr', password: 'pw');
      expect(loginRes['requireOtp'], isTrue);
      expect(client.hasAccessToken, isFalse);

      final otpRes = await client.verifyOtp(userId: 42, otp: '123456');
      expect(otpRes['accessToken'], 'jwt-access-1');
      expect(client.accessToken, 'jwt-access-1');
      expect(client.refreshToken, 'jwt-refresh-1');
    });

    test(
        'global login omits X-Tenant & tenantSlug, auto-configures resolved tenantSlug from challenge, and hides slug UI',
        () async {
      final seenHeaders = <String, Map<String, String>>{};
      final mockHttp = MockClient((req) async {
        seenHeaders[req.url.path] = Map<String, String>.from(req.headers);
        if (req.url.path.endsWith('/auth/login')) {
          final body = jsonDecode(req.body) as Map<String, dynamic>;
          expect(body.containsKey('tenantSlug'), isFalse);
          expect(body['clientType'], 'mobile');
          expect(req.headers.containsKey('X-Tenant'), isFalse);
          return http.Response(
            jsonEncode({
              'requireOtp': true,
              'tenantSlug': 'abc',
              'userId': 99,
              'username': 'rajesh_abc',
              'phone': '+91 98*** **999',
              'message': 'OTP sent',
            }),
            200,
          );
        }
        if (req.url.path.endsWith('/auth/otp/verify')) {
          expect(req.headers['X-Tenant'], 'abc');
          return http.Response(
            jsonEncode({
              'accessToken': 'jwt-abc-1',
              'refreshToken': 'refresh-abc-1',
              'tenant': {'id': 2, 'slug': 'abc', 'name': 'ABC Infra'},
              'user': {'id': 99, 'username': 'rajesh_abc', 'profileCompleted': true},
            }),
            200,
          );
        }
        return http.Response('Not found', 404);
      });

      final client = ErpApiClient(
        httpClient: mockHttp,
        baseUrl: 'https://nexbuilderp.com/api/v1',
      );
      final loginRes = await client.login(username: 'rajesh_abc', password: 'pw');
      expect(loginRes['tenantSlug'], 'abc');
      expect(client.tenantSlug, 'abc');

      await client.verifyOtp(userId: 99, otp: '999999');
      expect(seenHeaders['/api/v1/auth/otp/verify']?['X-Tenant'], 'abc');
    });

    testWidgets('LoginScreen hides Tenant Slug and Server Settings controls',
        (tester) async {
      await tester.pumpWidget(
        const ProviderScope(
          child: MaterialApp(home: LoginScreen()),
        ),
      );
      await tester.tap(find.text('ERP Account'));
      await tester.pumpAndSettle();

      expect(find.widgetWithText(TextField, 'Username'), findsOneWidget);
      expect(find.widgetWithText(TextField, 'Password'), findsOneWidget);
      expect(find.text('Server Settings'), findsNothing);
      expect(find.text('Hide Server'), findsNothing);
      expect(find.text('Tenant Slug'), findsNothing);
      expect(find.text('API Base URL'), findsNothing);
    });

    test('retries 401 once after refreshing accessToken', () async {
      var meCalls = 0;
      var refreshCalls = 0;
      final mockHttp = MockClient((req) async {
        if (req.url.path.endsWith('/auth/me')) {
          meCalls++;
          if (meCalls == 1) {
            return http.Response(
              jsonEncode({'message': 'Expired'}),
              401,
            );
          }
          expect(req.headers['Authorization'], 'Bearer fresh-jwt');
          return http.Response(jsonEncode({'id': 42}), 200);
        }
        if (req.url.path.endsWith('/auth/refresh')) {
          refreshCalls++;
          return http.Response(
            jsonEncode({
              'accessToken': 'fresh-jwt',
              'refreshToken': 'fresh-refresh',
            }),
            200,
          );
        }
        return http.Response('Not found', 404);
      });

      final client = ErpApiClient(
        httpClient: mockHttp,
        baseUrl: 'https://nexbuilderp.com/api/v1',
        tenantSlug: 'kings',
      )..configure(accessToken: 'stale-jwt', refreshToken: 'old-refresh');

      final me = await client.getMe();
      expect(me['id'], 42);
      expect(refreshCalls, 1);
      expect(client.accessToken, 'fresh-jwt');
    });
  });

  group('PunchNotifier accuracy and geofence enforcement', () {
    const site = WorkLocation(
      id: '1',
      code: 'SITE-KH',
      name: 'Kings Heights',
      locationType: LocationType.site,
      latitude: 19.0624,
      longitude: 72.8841,
      radiusMeters: 200,
      isPrimary: true,
      maxAccuracyMeters: 30,
    );

    const emp = Employee(
      id: '6',
      name: 'Site Engineer',
      code: 'SITEMGR',
      role: 'Site Manager',
      employeeType: EmployeeType.site,
      assignedLocationIds: ['1'],
      shiftStart: '09:00',
      shiftEnd: '18:00',
      phone: '9820000006',
    );

    test('rejects live capture when GPS accuracy exceeds 30m site limit',
        () async {
      final png = await _solidPng(const Color(0xFF64748B));
      final repo = ApiAttendanceRepository(
        apiClient: ErpApiClient(),
        locationService: _StubLocationService(
          LocationResult(
            latitude: 19.0624,
            longitude: 72.8841,
            accuracyMeters: 52.0,
            capturedAt: DateTime.now().toUtc(),
          ),
        ),
        employee: emp,
      );

      final container = ProviderContainer(
        overrides: [
          attendanceRepositoryProvider.overrideWithValue(repo),
          cameraServiceProvider.overrideWithValue(_StubCameraService(png)),
        ],
      );
      addTearDown(container.dispose);

      final ok = await container.read(punchProvider.notifier).captureAndWatermarkLive(
            location: site,
            staffName: emp.name,
          );

      final state = container.read(punchProvider);
      expect(ok, isFalse);
      expect(state.failureReason, contains('30 m limit'));
    });

    test('rejects live capture when GPS timestamp is older than 60 seconds',
        () async {
      final png = await _solidPng(const Color(0xFF64748B));
      final repo = ApiAttendanceRepository(
        apiClient: ErpApiClient(),
        locationService: _StubLocationService(
          LocationResult(
            latitude: 19.0624,
            longitude: 72.8841,
            accuracyMeters: 10.0,
            capturedAt:
                DateTime.now().toUtc().subtract(const Duration(seconds: 75)),
          ),
        ),
        employee: emp,
      );

      final container = ProviderContainer(
        overrides: [
          attendanceRepositoryProvider.overrideWithValue(repo),
          cameraServiceProvider.overrideWithValue(_StubCameraService(png)),
        ],
      );
      addTearDown(container.dispose);

      final ok = await container.read(punchProvider.notifier).captureAndWatermarkLive(
            location: site,
            staffName: emp.name,
          );

      final state = container.read(punchProvider);
      expect(ok, isFalse);
      expect(state.failureReason, contains('older than 60s'));
    });

    test(
        'ApiAttendanceRepository.getAssignedLocations parses geofenceEnforced=false as Flexible GPS with 150m accuracy limit',
        () async {
      final mockHttp = MockClient((req) async {
        if (req.url.path.endsWith('/trushift/assigned-sites')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'geofenceEnforced': false,
                'sites': [
                  {
                    'id': 1,
                    'code': 'SITE-KH',
                    'name': 'Kings Heights',
                    'latitude': '19.0624000',
                    'longitude': '72.8841000',
                    'geofenceRadius': 200,
                    'maxAccuracyMeters': 30,
                    'hasCoordinates': true,
                    'geofenceEnforced': false,
                  },
                ],
              },
            }),
            200,
          );
        }
        return http.Response('Not found', 404);
      });

      final repo = ApiAttendanceRepository(
        apiClient: ErpApiClient(
          httpClient: mockHttp,
          baseUrl: 'https://nexbuilderp.com/api/v1',
          tenantSlug: 'kings',
        ),
        locationService: _StubLocationService(
          LocationResult(
            latitude: 37.3346,
            longitude: -122.0090,
            accuracyMeters: 65.0,
            capturedAt: DateTime.now().toUtc(),
          ),
        ),
        employee: emp,
      );

      final locs = await repo.getAssignedLocations();
      expect(locs, hasLength(1));
      expect(locs.first.geofenceEnforced, isFalse);
      expect(locs.first.maxAccuracyMeters, 150.0);
    });

    test(
        'PunchNotifier rejects outside-radius when strict but allows remote capture when geofenceEnforced=false',
        () async {
      final png = await _solidPng(const Color(0xFF64748B));
      final remoteRepo = ApiAttendanceRepository(
        apiClient: ErpApiClient(),
        locationService: _StubLocationService(
          LocationResult(
            latitude: 37.3346,
            longitude: -122.0090,
            accuracyMeters: 20.0,
            capturedAt: DateTime.now().toUtc(),
          ),
        ),
        employee: emp,
      );

      final strictContainer = ProviderContainer(
        overrides: [
          attendanceRepositoryProvider.overrideWithValue(remoteRepo),
          cameraServiceProvider.overrideWithValue(_StubCameraService(png)),
        ],
      );
      addTearDown(strictContainer.dispose);

      final strictOk = await strictContainer
          .read(punchProvider.notifier)
          .captureAndWatermarkLive(
            location: site,
            staffName: emp.name,
          );
      expect(strictOk, isFalse);
      expect(strictContainer.read(punchProvider).failureReason, contains('away from'));

      final flexSite = site.copyWith(
        geofenceEnforced: false,
        maxAccuracyMeters: 150.0,
      );
      final flexContainer = ProviderContainer(
        overrides: [
          attendanceRepositoryProvider.overrideWithValue(remoteRepo),
          cameraServiceProvider.overrideWithValue(_StubCameraService(png)),
        ],
      );
      addTearDown(flexContainer.dispose);

      final flexOk = await flexContainer
          .read(punchProvider.notifier)
          .captureAndWatermarkLive(
            location: flexSite,
            staffName: emp.name,
          );
      expect(flexOk, isTrue);
      expect(flexContainer.read(punchProvider).failureReason, isNull);
    });

    test(
        'HomeDashboardNotifier unlocks punch & clears boundary warning when geofenceEnforced=false',
        () async {
      SharedPreferences.setMockInitialValues({});
      final mockHttp = MockClient((req) async {
        if (req.url.path.endsWith('/auth/login')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'accessToken': 'jwt-flex-1',
                'user': {
                  'id': 6,
                  'username': 'applereview',
                  'fullName': 'Apple Reviewer',
                  'email': 'review@kings.com',
                  'phone': '+91 98201 12345',
                  'profileCompleted': true,
                  'assignedSites': <Map<String, dynamic>>[{'id': 1}],
                  'role': {'id': 6, 'code': 'sitemgr', 'name': 'Site Manager'},
                },
              },
            }),
            200,
          );
        }
        if (req.url.path.endsWith('/trushift/assigned-sites')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'profileCompleted': true,
                'geofenceEnforced': false,
                'sites': [
                  {
                    'id': 1,
                    'code': 'SITE-KH',
                    'name': 'Kings Heights',
                    'latitude': '19.0624000',
                    'longitude': '72.8841000',
                    'geofenceRadius': 200,
                    'maxAccuracyMeters': 30,
                    'hasCoordinates': true,
                    'geofenceEnforced': false,
                  },
                ],
              },
            }),
            200,
          );
        }
        if (req.url.path.endsWith('/trushift/logs')) {
          return http.Response(
            jsonEncode({'success': true, 'data': {'logs': <Map<String, dynamic>>[]}}),
            200,
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': <String, dynamic>{}}), 200);
      });

      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(ErpApiClient(httpClient: mockHttp)),
          locationServiceProvider.overrideWithValue(
            _StubLocationService(
              LocationResult(
                latitude: 37.3346,
                longitude: -122.0090,
                accuracyMeters: 65.0,
                capturedAt: DateTime.now().toUtc(),
              ),
            ),
          ),
        ],
      );
      addTearDown(container.dispose);

      await container.read(authProvider.notifier).loginWithErp(
            username: 'applereview',
            password: 'password',
          );

      container.read(homeDashboardProvider);
      await Future<void>.delayed(const Duration(milliseconds: 80));

      final dash = container.read(homeDashboardProvider);
      expect(dash.selectedLocation.geofenceEnforced, isFalse);
      expect(dash.isInsideGeofence, isTrue);
      expect(dash.isNearBoundary, isFalse);
      expect(dash.isAccuracyTooLow, isFalse);
      expect(dash.isAttendanceBlocked, isFalse);
    });

    test('SettingsNotifier persists language and punch-out reminder', () async {
      SharedPreferences.setMockInitialValues({});
      final container = ProviderContainer();
      addTearDown(container.dispose);

      container.read(settingsProvider.notifier).setLocale(const Locale('hi'));
      container
          .read(settingsProvider.notifier)
          .setPunchOutReminder(const TimeOfDay(hour: 18, minute: 30));

      final state = container.read(settingsProvider);
      expect(state.locale.languageCode, 'hi');
      expect(state.punchOutReminder.hour, 18);
      expect(state.punchOutReminder.minute, 30);
    });
  });
}
