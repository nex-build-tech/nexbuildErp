import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:trueshift/app/app.dart';
import 'package:trueshift/core/services/api_client.dart';
import 'package:trueshift/core/services/location_service.dart';
import 'package:trueshift/core/widgets/geofence_map_view.dart';
import 'package:trueshift/core/widgets/trueshift_logo.dart';
import 'package:trueshift/data/models/employee.dart';
import 'package:trueshift/data/models/punch.dart';
import 'package:trueshift/data/repositories/api_attendance_repository.dart';
import 'package:trueshift/features/auth/presentation/login_screen.dart';
import 'package:trueshift/features/auth/providers/auth_provider.dart';
import 'package:trueshift/features/home/presentation/home_screen.dart';
import 'package:trueshift/features/today/presentation/today_screen.dart';

void main() {
  testWidgets('GeofenceMapView mounts real FlutterMap with site & user markers',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: GeofenceMapView(
            siteLatitude: 18.5204,
            siteLongitude: 73.8567,
            userLatitude: 18.5230,
            userLongitude: 73.8590,
            gpsAccuracyMeters: 14.0,
            isInside: false,
            radiusMeters: 200,
            distanceMeters: 340,
            siteName: 'Tower B',
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();

    expect(find.byType(FlutterMap), findsOneWidget);
    expect(find.byType(CircleLayer), findsOneWidget);
    expect(find.byType(MarkerLayer), findsOneWidget);
    expect(find.byType(PolylineLayer), findsOneWidget);
    expect(find.text('Live Map'), findsOneWidget);
    expect(find.text('Radius 200 m'), findsOneWidget);
    expect(find.text('© OpenStreetMap'), findsOneWidget);
  });

  testWidgets('GeofenceMapView shows safe fallback when coordinates are missing',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: GeofenceMapView(
            siteLatitude: 0,
            siteLongitude: 0,
            hasCoordinates: false,
            isInside: false,
            radiusMeters: 150,
            distanceMeters: 0,
          ),
        ),
      ),
    );

    await tester.pumpAndSettle();

    expect(find.byType(FlutterMap), findsNothing);
    expect(
      find.text('Site GPS coordinates not configured yet'),
      findsOneWidget,
    );
    expect(find.text('Allowed radius: 150 m'), findsOneWidget);
  });

  testWidgets('SplashScreen centers TrueShift-Logo-Pack mark, wordmark, and tagline',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      const ProviderScope(
        child: TrueShiftApp(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 500));

    final logos = find.byType(TrueShiftLogo);
    expect(logos, findsNWidgets(2));
    expect(tester.getCenter(logos.at(0)).dx, closeTo(412.0 / 2.0, 1.5));
    expect(tester.getCenter(logos.at(1)).dx, closeTo(412.0 / 2.0, 1.5));
    expect(
      tester.getCenter(find.text('Real hours. Real shifts.')).dx,
      closeTo(412.0 / 2.0, 1.5),
    );

    // Let splash timer complete cleanly before test ends.
    await tester.pump(const Duration(milliseconds: 1200));
    await tester.pumpAndSettle();
  });

  testWidgets('Login screen and defaults use TrueShift branding without NexBuild',
      (WidgetTester tester) async {
    const defaultAuth = AuthState();
    const defaultEmployee = Employee(
      id: '1',
      name: 'Ramesh Kumar',
      code: 'EMP-1',
      role: 'Engineer',
      employeeType: EmployeeType.site,
      assignedLocationIds: ['loc1'],
      shiftStart: '09:00',
      shiftEnd: '18:00',
      phone: '9876543210',
    );
    expect(defaultAuth.tenantName, 'TrueShift');
    expect(defaultEmployee.tenantName, 'TrueShift');

    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(
          home: LoginScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(TrueShiftLogo), findsNWidgets(2));
    expect(find.textContaining('NexBuild'), findsNothing);
    expect(find.textContaining('NexBuildERP'), findsNothing);
  });

  testWidgets('HomeScreen displays primary TrueShiftLogo in top AppBar',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(
          home: HomeScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.descendant(
        of: find.byType(AppBar),
        matching: find.byType(TrueShiftLogo),
      ),
      findsOneWidget,
    );
    expect(find.textContaining('Ramesh'), findsOneWidget);
    expect(find.byType(FlutterMap), findsOneWidget);
  });

  testWidgets('TodayScreen Punch Locations section renders real FlutterMap',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(
          home: TodayScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('PUNCH LOCATIONS'), findsOneWidget);
    expect(find.byType(FlutterMap), findsOneWidget);
    expect(find.text('IN'), findsAtLeastNWidgets(1));
    expect(find.text('OUT'), findsAtLeastNWidgets(1));
    expect(find.text('Punch In'), findsAtLeastNWidgets(1));
    expect(find.text('Punch Out'), findsAtLeastNWidgets(1));
    expect(find.text('Site Centre'), findsOneWidget);
  });

  test('getPunchesForDay falls back to /trushift/logs when summary omits coordinates',
      () async {
    final now = DateTime.now();
    final dateKey =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';

    final mockClient = MockClient((request) async {
      if (request.url.path.endsWith('/trushift/my-summary')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'days': [
                {
                  'date': dateKey,
                  'punches': [
                    {
                      'uuid': 'p-1',
                      'siteId': 1,
                      'punchType': 'check_in',
                      'punchedAt': now.toUtc().toIso8601String(),
                      'distanceMeters': 25,
                    },
                  ],
                },
              ],
            },
          }),
          200,
        );
      }
      if (request.url.path.endsWith('/trushift/logs')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'logs': [
                {
                  'uuid': 'p-1',
                  'userId': 7,
                  'siteId': 1,
                  'punchType': 'check_in',
                  'punchedAt': now.toUtc().toIso8601String(),
                  'latitude': '19.069053',
                  'longitude': '72.876632',
                  'distanceMeters': 25,
                },
              ],
            },
          }),
          200,
        );
      }
      return http.Response('{}', 404);
    });

    final api = ErpApiClient(
      httpClient: mockClient,
      baseUrl: 'https://nexbuilderp.com/api/v1',
    );
    final repo = ApiAttendanceRepository(
      apiClient: api,
      locationService: GeolocatorLocationService(),
      employee: const Employee(
        id: '7',
        name: 'Sahil',
        code: 'E-7',
        role: 'Engineer',
        employeeType: EmployeeType.site,
        assignedLocationIds: ['1'],
        shiftStart: '09:00',
        shiftEnd: '18:00',
        phone: '9999999999',
      ),
    );

    final punches = await repo.getPunchesForDay(now);
    expect(punches, hasLength(1));
    expect(punches.first.punchType, PunchType.punchIn);
    expect(punches.first.latitude, closeTo(19.069053, 0.0001));
    expect(punches.first.longitude, closeTo(72.876632, 0.0001));
  });
}
