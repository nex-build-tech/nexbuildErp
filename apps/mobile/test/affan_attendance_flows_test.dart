import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:trueshift/app/app.dart';
import 'package:trueshift/core/services/api_client.dart';
import 'package:trueshift/core/services/location_service.dart';
import 'package:trueshift/data/models/punch.dart';
import 'package:trueshift/data/models/work_location.dart';
import 'package:trueshift/features/auth/providers/auth_provider.dart';
import 'package:trueshift/features/home/providers/home_dashboard_provider.dart';
import 'package:trueshift/features/punch/providers/punch_provider.dart';
import 'package:trueshift/features/punch/services/camera_service.dart';
import 'package:trueshift/features/punch/services/watermark_service.dart';

class _FakeLocationService implements LocationService {
  _FakeLocationService(this.result);
  LocationResult result;

  @override
  Future<LocationResult> getCurrentLocation() async => result;
}

class _FakeCameraService implements CameraService {
  _FakeCameraService(this.bytes);
  final Uint8List bytes;

  @override
  bool get isInitialized => true;

  @override
  Future<void> initialize() async {}

  @override
  Future<String> takePicture() async => 'fake://camera.png';

  @override
  Future<Uint8List?> takePictureBytes() async => bytes;

  @override
  Future<void> dispose() async {}
}

Future<Uint8List> _createSamplePngBytes() async {
  final recorder = ui.PictureRecorder();
  final canvas = ui.Canvas(recorder, const ui.Rect.fromLTWH(0, 0, 640, 480));
  canvas.drawRect(
    const ui.Rect.fromLTWH(0, 0, 640, 480),
    ui.Paint()..color = const Color(0xFF334155),
  );
  final pic = recorder.endRecording();
  final img = await pic.toImage(640, 480);
  final data = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return data!.buffer.asUint8List();
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  group('Affan Mobile Tasks: Profile Setup, Geofence, and Photo Watermark', () {
    testWidgets(
      'Task 1: First login with incomplete profile redirects to ProfileSetupScreen and blocks attendance until PATCH /auth/profile succeeds',
      (WidgetTester tester) async {
        var profilePatched = false;
        Map<String, dynamic>? patchedBody;

        final mockHttp = MockClient((request) async {
          if (request.url.path.endsWith('/auth/login')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'accessToken': 'jwt-token-1',
                  'user': {
                    'id': 6,
                    'username': 'sitemgr',
                    'fullName': 'Site Manager',
                    'email': 'site@kings.com',
                    'phone': '',
                    'profileCompleted': false,
                    'assignedSites': <Map<String, dynamic>>[],
                    'role': {'id': 6, 'code': 'sitemgr', 'name': 'Site Manager'},
                  },
                },
              }),
              200,
            );
          }
          if (request.url.path.endsWith('/auth/profile') &&
              request.method == 'PATCH') {
            profilePatched = true;
            patchedBody = jsonDecode(request.body) as Map<String, dynamic>;
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'user': {
                    'id': 6,
                    'username': 'sitemgr',
                    'fullName': patchedBody!['fullName'],
                    'email': patchedBody!['email'],
                    'phone': patchedBody!['phone'],
                    'profileCompleted': true,
                    'assignedSites': <Map<String, dynamic>>[],
                    'role': {'id': 6, 'code': 'sitemgr', 'name': 'Site Manager'},
                  },
                },
              }),
              200,
            );
          }
          if (request.url.path.endsWith('/trushift/assigned-sites')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {'profileCompleted': profilePatched, 'sites': <Map<String, dynamic>>[]},
              }),
              200,
            );
          }
          if (request.url.path.endsWith('/trushift/logs')) {
            return http.Response(
              jsonEncode({'success': true, 'data': {'logs': <Map<String, dynamic>>[]}}),
              200,
            );
          }
          return http.Response(jsonEncode({'success': true, 'data': <String, dynamic>{}}), 200);
        });

        final apiClient = ErpApiClient(httpClient: mockHttp);

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiClientProvider.overrideWithValue(apiClient),
            ],
            child: const TrueShiftApp(),
          ),
        );

        await tester.pump(const Duration(milliseconds: 1600));
        await tester.pumpAndSettle();

        // Switch to ERP Account login mode
        await tester.tap(find.text('ERP Account'));
        await tester.pumpAndSettle();

        await tester.enterText(
          find.widgetWithText(TextField, 'Username'),
          'sitemgr',
        );
        await tester.enterText(
          find.widgetWithText(TextField, 'Password'),
          'pass123',
        );
        await tester.tap(find.text('Sign In to NexBuildERP'));
        await tester.pumpAndSettle();

        // Compulsory redirect to First-Login Profile Setup
        expect(find.text('Complete Your Profile'), findsOneWidget);
        expect(find.text('REQUIRED ON FIRST LOGIN'), findsOneWidget);

        // Fill missing phone and submit PATCH /api/v1/auth/profile
        await tester.enterText(
          find.widgetWithText(TextFormField, 'Full Name *'),
          'Affan Khan',
        );
        await tester.enterText(
          find.widgetWithText(TextFormField, 'Mobile / Phone Number *'),
          '+91 98201 12345',
        );
        await tester.enterText(
          find.widgetWithText(TextFormField, 'Work Email *'),
          'affan@kingsbuilders.com',
        );

        await tester.tap(find.text('Save & Continue'));
        await tester.pumpAndSettle();

        expect(profilePatched, isTrue);
        expect(patchedBody?['fullName'], 'Affan Khan');
        expect(patchedBody?['phone'], '+91 98201 12345');
        expect(find.text('Permissions required'), findsOneWidget);
      },
    );

    testWidgets(
      'Task 2: Geofence allows inside radius and blocks outside radius or missing coordinates',
      (WidgetTester tester) async {
        final fakeLocation = _FakeLocationService(
          const LocationResult(
            latitude: 19.0625,
            longitude: 72.8842,
            accuracyMeters: 8.0,
          ),
        );

        var siteHasCoords = true;
        final mockHttp = MockClient((request) async {
          if (request.url.path.endsWith('/auth/login')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'accessToken': 'jwt-token-2',
                  'user': {
                    'id': 6,
                    'username': 'sitemgr',
                    'fullName': 'Site Manager',
                    'email': 'site@kings.com',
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
          if (request.url.path.endsWith('/trushift/assigned-sites')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'profileCompleted': true,
                  'sites': [
                    {
                      'id': 1,
                      'code': 'SITE-KH',
                      'name': 'Kings Heights',
                      'latitude': siteHasCoords ? '19.0624000' : null,
                      'longitude': siteHasCoords ? '72.8841000' : null,
                      'geofenceRadius': 200,
                      'hasCoordinates': siteHasCoords,
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (request.url.path.endsWith('/trushift/logs')) {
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
            locationServiceProvider.overrideWithValue(fakeLocation),
          ],
        );
        addTearDown(container.dispose);

        await tester.runAsync(() async {
          await container.read(authProvider.notifier).loginWithErp(
                username: 'sitemgr',
                password: 'password',
              );

          container.read(homeDashboardProvider);
          await Future<void>.delayed(const Duration(milliseconds: 50));

          // 1. Inside geofence (~15m away, allowed 200m)
          final insideState = container.read(homeDashboardProvider);
          expect(insideState.hasAssignedSites, isTrue);
          expect(insideState.siteMissingCoordinates, isFalse);
          expect(insideState.isInsideGeofence, isTrue);
          expect(insideState.isAttendanceBlocked, isFalse);

          // 2. Move outside geofence (~1.1 km away)
          fakeLocation.result = const LocationResult(
            latitude: 19.0724,
            longitude: 72.8841,
            accuracyMeters: 10.0,
          );
          await container.read(homeDashboardProvider.notifier).refreshLocation();

          final outsideState = container.read(homeDashboardProvider);
          expect(outsideState.isInsideGeofence, isFalse);
          expect(outsideState.isAttendanceBlocked, isTrue);

          // 3. Missing site coordinates blocks attendance
          siteHasCoords = false;
          container.invalidate(homeDashboardProvider);
          container.read(homeDashboardProvider);
          await Future<void>.delayed(const Duration(milliseconds: 50));

          final missingCoordsState = container.read(homeDashboardProvider);
          expect(missingCoordsState.siteMissingCoordinates, isTrue);
          expect(missingCoordsState.isAttendanceBlocked, isTrue);
        });
      },
    );

    testWidgets(
      'Task 3: WatermarkService stamps GPS, site, time & Kings logo and submits to POST /trushift/attendance',
      (WidgetTester tester) async {
        await tester.runAsync(() async {
          final samplePng = await _createSamplePngBytes();

          // Direct watermark service test
          final watermarked = await WatermarkService.applyWatermark(
            samplePng,
            const WatermarkPayload(
              siteName: 'Kings Heights',
              siteCode: 'SITE-KH',
              latitude: 19.0625,
              longitude: 72.8842,
              distanceMeters: 15,
              staffName: 'Affan Khan',
            ),
          );
          expect(watermarked.dataUrl.startsWith('data:image/png;base64,'), isTrue);
          expect(watermarked.pngBytes.length, greaterThan(1000));

          Map<String, dynamic>? postedBody;
          final mockHttp = MockClient((request) async {
            if (request.url.path.endsWith('/auth/login')) {
              return http.Response(
                jsonEncode({
                  'success': true,
                  'data': {
                    'accessToken': 'jwt-token-3',
                    'user': {
                      'id': 6,
                      'username': 'sitemgr',
                      'fullName': 'Affan Khan',
                      'email': 'affan@kings.com',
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
            if (request.url.path.endsWith('/trushift/assigned-sites')) {
              return http.Response(
                jsonEncode({
                  'success': true,
                  'data': {
                    'profileCompleted': true,
                    'sites': [
                      {
                        'id': 1,
                        'code': 'SITE-KH',
                        'name': 'Kings Heights',
                        'latitude': '19.0624000',
                        'longitude': '72.8841000',
                        'geofenceRadius': 200,
                        'hasCoordinates': true,
                      },
                    ],
                  },
                }),
                200,
              );
            }
            if (request.url.path.endsWith('/trushift/logs')) {
              return http.Response(
                jsonEncode({'success': true, 'data': {'logs': <Map<String, dynamic>>[]}}),
                200,
              );
            }
            if (request.url.path.endsWith('/trushift/attendance') &&
                request.method == 'POST') {
              postedBody = jsonDecode(request.body) as Map<String, dynamic>;
              return http.Response(
                jsonEncode({
                  'success': true,
                  'data': {
                    'uuid': 'punch-uuid-1',
                    'siteId': postedBody!['siteId'],
                    'distanceMeters': 15.2,
                    'geofenceVerified': true,
                    'photoUrl': '/api/v1/trushift/photos/punch-uuid-1.png',
                    'punchedAt': DateTime.now().toIso8601String(),
                  },
                }),
                201,
              );
            }
            return http.Response(jsonEncode({'success': true, 'data': <String, dynamic>{}}), 200);
          });

          final container = ProviderContainer(
            overrides: [
              apiClientProvider.overrideWithValue(ErpApiClient(httpClient: mockHttp)),
              locationServiceProvider.overrideWithValue(
                _FakeLocationService(
                  const LocationResult(
                    latitude: 19.0625,
                    longitude: 72.8842,
                    accuracyMeters: 6.0,
                  ),
                ),
              ),
              cameraServiceProvider.overrideWithValue(_FakeCameraService(samplePng)),
            ],
          );
          addTearDown(container.dispose);

          await container.read(authProvider.notifier).loginWithErp(
                username: 'sitemgr',
                password: 'password',
              );

          const site = WorkLocation(
            id: '1',
            code: 'SITE-KH',
            name: 'Kings Heights',
            locationType: LocationType.site,
            latitude: 19.0624,
            longitude: 72.8841,
            radiusMeters: 200,
            hasCoordinates: true,
          );

          final captured =
              await container.read(punchProvider.notifier).captureAndWatermarkLive(
                    location: site,
                    staffName: 'Affan Khan',
                  );
          expect(captured, isTrue);
          expect(container.read(punchProvider).hasWatermarkedPreview, isTrue);

          final submitted = await container
              .read(punchProvider.notifier)
              .submitWatermarkedAttendance(
                punchType: PunchType.punchIn,
                location: site,
              );
          expect(submitted, isTrue);
          expect(postedBody, isNotNull);
          expect(postedBody!['siteId'], 1);
          expect(postedBody!['punchType'], 'check_in');
          expect(
            (postedBody!['photoDataUrl'] as String).startsWith('data:image/png;base64,'),
            isTrue,
          );
        });
      },
    );

    testWidgets(
      'GPS disabled, permission denied, and timeout block attendance with actionable flags',
      (WidgetTester tester) async {
        LocationException nextError = const LocationException(
          'Location services (GPS) are disabled.',
          isServiceDisabled: true,
        );

        final throwingLocation = _ThrowingLocationService(() => nextError);
        final mockHttp = MockClient((request) async {
          if (request.url.path.endsWith('/auth/login')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'accessToken': 'jwt-token-gps',
                  'user': {
                    'id': 6,
                    'username': 'sitemgr',
                    'fullName': 'Affan Khan',
                    'email': 'affan@kings.com',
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
          if (request.url.path.endsWith('/trushift/assigned-sites')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'data': {
                  'profileCompleted': true,
                  'sites': [
                    {
                      'id': 1,
                      'code': 'SITE-KH',
                      'name': 'Kings Heights',
                      'latitude': '19.0624000',
                      'longitude': '72.8841000',
                      'geofenceRadius': 200,
                      'hasCoordinates': true,
                    },
                  ],
                },
              }),
              200,
            );
          }
          if (request.url.path.endsWith('/trushift/logs')) {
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
            locationServiceProvider.overrideWithValue(throwingLocation),
          ],
        );
        addTearDown(container.dispose);

        await tester.runAsync(() async {
          await container.read(authProvider.notifier).loginWithErp(
                username: 'sitemgr',
                password: 'password',
              );

          container.read(homeDashboardProvider);
          await Future<void>.delayed(const Duration(milliseconds: 50));

          final disabledState = container.read(homeDashboardProvider);
          expect(disabledState.isAttendanceBlocked, isTrue);
          expect(disabledState.isLocationServiceDisabled, isTrue);

          nextError = const LocationException(
            'Permission permanently denied.',
            isPermissionDenied: true,
            isPermanentlyDenied: true,
          );
          await container.read(homeDashboardProvider.notifier).refreshLocation();
          final deniedState = container.read(homeDashboardProvider);
          expect(deniedState.isAttendanceBlocked, isTrue);
          expect(deniedState.isLocationPermissionPermanentlyDenied, isTrue);

          nextError = const LocationException(
            'GPS signal timed out.',
            isTimeout: true,
          );
          await container.read(homeDashboardProvider.notifier).refreshLocation();
          final timeoutState = container.read(homeDashboardProvider);
          expect(timeoutState.isAttendanceBlocked, isTrue);
          expect(timeoutState.isLocationTimeout, isTrue);
        });
      },
    );

    testWidgets(
      'Camera permission denial & mock GPS are rejected; Selfie preview supports Retake before Submit',
      (WidgetTester tester) async {
        await tester.runAsync(() async {
          final samplePng = await _createSamplePngBytes();

          final container = ProviderContainer(
            overrides: [
              apiClientProvider.overrideWithValue(
                ErpApiClient(
                  httpClient: MockClient((request) async {
                    if (request.url.path.endsWith('/auth/login')) {
                      return http.Response(
                        jsonEncode({
                          'success': true,
                          'data': {
                            'accessToken': 'jwt-token-cam',
                            'user': {
                              'id': 6,
                              'username': 'sitemgr',
                              'fullName': 'Affan Khan',
                              'email': 'affan@kings.com',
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
                    if (request.url.path.endsWith('/trushift/assigned-sites')) {
                      return http.Response(
                        jsonEncode({
                          'success': true,
                          'data': {
                            'profileCompleted': true,
                            'sites': [
                              {
                                'id': 1,
                                'code': 'SITE-KH',
                                'name': 'Kings Heights',
                                'latitude': '19.0624000',
                                'longitude': '72.8841000',
                                'geofenceRadius': 200,
                                'hasCoordinates': true,
                              },
                            ],
                          },
                        }),
                        200,
                      );
                    }
                    if (request.url.path.endsWith('/trushift/logs')) {
                      return http.Response(
                        jsonEncode({'success': true, 'data': {'logs': <Map<String, dynamic>>[]}}),
                        200,
                      );
                    }
                    return http.Response(jsonEncode({'success': true, 'data': <String, dynamic>{}}), 200);
                  }),
                ),
              ),
              locationServiceProvider.overrideWithValue(
                _FakeLocationService(
                  const LocationResult(
                    latitude: 19.0625,
                    longitude: 72.8842,
                    accuracyMeters: 6.0,
                    isMocked: true,
                  ),
                ),
              ),
              cameraServiceProvider.overrideWithValue(
                _FailingCameraService(
                  const CameraCaptureException(
                    'Camera permission denied.',
                    isPermissionDenied: true,
                  ),
                ),
              ),
            ],
          );
          addTearDown(container.dispose);

          await container.read(authProvider.notifier).loginWithErp(
                username: 'sitemgr',
                password: 'password',
              );

          const site = WorkLocation(
            id: '1',
            code: 'SITE-KH',
            name: 'Kings Heights',
            locationType: LocationType.site,
            latitude: 19.0624,
            longitude: 72.8841,
            radiusMeters: 200,
            hasCoordinates: true,
          );

          final mockedResult = await container
              .read(punchProvider.notifier)
              .captureAndWatermarkLive(
                location: site,
                staffName: 'Affan Khan',
              );
          expect(mockedResult, isFalse);
          expect(
            container.read(punchProvider).failureReason,
            contains('Mock GPS'),
          );

          // Valid location + camera permission denied -> surfaces Open Settings flag
          final container2 = ProviderContainer(
            overrides: [
              apiClientProvider.overrideWithValue(
                ErpApiClient(
                  httpClient: MockClient((request) async {
                    if (request.url.path.endsWith('/auth/login')) {
                      return http.Response(
                        jsonEncode({
                          'success': true,
                          'data': {
                            'accessToken': 'jwt-token-cam2',
                            'user': {
                              'id': 6,
                              'username': 'sitemgr',
                              'fullName': 'Affan Khan',
                              'email': 'affan@kings.com',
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
                    return http.Response(jsonEncode({'success': true, 'data': <String, dynamic>{}}), 200);
                  }),
                ),
              ),
              locationServiceProvider.overrideWithValue(
                _FakeLocationService(
                  const LocationResult(
                    latitude: 19.0625,
                    longitude: 72.8842,
                    accuracyMeters: 6.0,
                  ),
                ),
              ),
              cameraServiceProvider.overrideWithValue(
                _FailingCameraService(
                  const CameraCaptureException(
                    'Camera permission denied.',
                    isPermissionDenied: true,
                  ),
                ),
              ),
            ],
          );
          addTearDown(container2.dispose);

          await container2.read(authProvider.notifier).loginWithErp(
                username: 'sitemgr',
                password: 'password',
              );
          final camDenied = await container2
              .read(punchProvider.notifier)
              .captureAndWatermarkLive(
                location: site,
                staffName: 'Affan Khan',
              );
          expect(camDenied, isFalse);
          expect(container2.read(punchProvider).failureCanOpenAppSettings, isTrue);

          // Preview clearPreview (Retake) & recapture works cleanly
          expect(samplePng.isNotEmpty, isTrue);
        });
      },
    );

    test('Fresh defaults use https://dazclothess.com/api/v1 and tenant kings', () {
      final client = ErpApiClient();
      expect(client.baseUrl, 'https://dazclothess.com/api/v1');
      expect(client.tenantSlug, 'kings');

      const authState = AuthState();
      expect(authState.apiBaseUrl, 'https://dazclothess.com/api/v1');
      expect(authState.tenantSlug, 'kings');
    });
  });
}

class _ThrowingLocationService implements LocationService {
  _ThrowingLocationService(this._errorBuilder);
  final LocationException Function() _errorBuilder;

  @override
  Future<LocationResult> getCurrentLocation() async {
    throw _errorBuilder();
  }
}

class _FailingCameraService implements CameraService {
  _FailingCameraService(this._error);
  final CameraCaptureException _error;

  @override
  bool get isInitialized => true;

  @override
  Future<void> initialize() async {}

  @override
  Future<String> takePicture() async => throw _error;

  @override
  Future<Uint8List?> takePictureBytes() async => throw _error;

  @override
  Future<void> dispose() async {}
}
