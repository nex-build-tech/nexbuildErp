import 'dart:math' as math;

import '../../core/config/attendance_config.dart';
import '../../core/services/api_client.dart';
import '../../core/services/location_service.dart';
import '../../core/utils/attendance_logic.dart';
import '../models/day_summary.dart';
import '../models/employee.dart';
import '../models/punch.dart';
import '../models/work_location.dart';
import 'attendance_repository.dart';

class ApiAttendanceRepository implements AttendanceRepository {
  ApiAttendanceRepository({
    required this.apiClient,
    required this.locationService,
    required this.employee,
  });

  final ErpApiClient apiClient;
  final LocationService locationService;
  final Employee employee;

  LocationResult? _lastLocationResult;
  LocationResult? get lastLocationResult => _lastLocationResult;

  String? activeOverrideUuid;
  String? activeOverrideSiteId;
  AttendanceConfig _activeConfig = const AttendanceConfig();
  AttendanceConfig get activeConfig => _activeConfig;

  @override
  bool get isMockOutsideRadius => false;

  @override
  void toggleMockRadius(bool outside) {
    // No-op in live API mode
  }

  @override
  Future<Employee> getCurrentEmployee() async {
    return _employeeWithShift();
  }

  Employee _employeeWithShift() {
    return employee;
  }

  @override
  Future<List<WorkLocation>> getAssignedLocations() async {
    final data = await apiClient.getAssignedSites();
    final shiftRaw = data['shift'];
    if (shiftRaw is Map<String, dynamic>) {
      _parseShiftIntoConfig(shiftRaw);
    }

    final topGeofenceEnforced = data['geofenceEnforced'] != false;
    final rawSites = data['sites'];
    if (rawSites is! List) return const [];

    final parsed = <WorkLocation>[];
    for (var i = 0; i < rawSites.length; i++) {
      final item = rawSites[i];
      if (item is! Map<String, dynamic>) continue;
      final lat = double.tryParse(item['latitude']?.toString() ?? '');
      final lng = double.tryParse(item['longitude']?.toString() ?? '');
      final hasCoords =
          item['hasCoordinates'] == true && lat != null && lng != null;
      final radius =
          double.tryParse(item['geofenceRadius']?.toString() ?? '') ?? 200.0;
      final maxAcc =
          double.tryParse(item['maxAccuracyMeters']?.toString() ?? '') ?? 30.0;
      final allowOffline = item['allowOfflinePunch'] == true;
      final siteGeofenceEnforced =
          topGeofenceEnforced && item['geofenceEnforced'] != false;

      parsed.add(
        WorkLocation(
          id: item['id'].toString(),
          code: item['code']?.toString(),
          name: item['name']?.toString() ?? 'Site #${item['id']}',
          locationType: LocationType.site,
          latitude: lat ?? 0.0,
          longitude: lng ?? 0.0,
          radiusMeters: radius,
          isPrimary: false,
          hasCoordinates: hasCoords,
          maxAccuracyMeters:
              siteGeofenceEnforced ? maxAcc : math.max(maxAcc, 150.0),
          allowOfflinePunch: allowOffline,
          geofenceEnforced: siteGeofenceEnforced,
        ),
      );
    }

    if (parsed.isEmpty) return const [];

    final primaryIdx = parsed.indexWhere((loc) => loc.hasCoordinates);
    final selectedIdx = primaryIdx >= 0 ? primaryIdx : 0;

    return [
      for (var i = 0; i < parsed.length; i++)
        parsed[i].copyWith(isPrimary: i == selectedIdx),
    ];
  }

  @override
  Future<List<Punch>> getPunchesForDay(DateTime date) async {
    final dateKey =
        '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
    final monthKey =
        '${date.year}-${date.month.toString().padLeft(2, '0')}';

    // Try self-scoped /my-summary first for consistent shift + IST grouping
    try {
      final summary = await apiClient.getMySummary(monthKey);
      if (summary['shift'] is Map<String, dynamic>) {
        _parseShiftIntoConfig(summary['shift'] as Map<String, dynamic>);
      }
      final activeOvr = summary['activeOverride'];
      if (activeOvr is Map<String, dynamic>) {
        activeOverrideUuid = activeOvr['uuid']?.toString();
        activeOverrideSiteId = activeOvr['siteId']?.toString();
      } else {
        activeOverrideUuid = null;
        activeOverrideSiteId = null;
      }
      if (summary['days'] is List) {
        for (final d in summary['days'] as List) {
          if (d is Map<String, dynamic> && d['date']?.toString() == dateKey) {
            final rawPunches = d['punches'];
            if (rawPunches is List) {
              final mapped = rawPunches
                  .whereType<Map<String, dynamic>>()
                  .map((p) {
                final ts =
                    DateTime.tryParse(p['punchedAt']?.toString() ?? '')
                            ?.toLocal() ??
                        date;
                return _mapLogToPunch(p, ts);
              }).toList()
                ..sort((a, b) => a.timestamp.compareTo(b.timestamp));

              final hasCoordinates = mapped.any(
                (p) => p.latitude.abs() > 0.0001 || p.longitude.abs() > 0.0001,
              );
              // Older backend deployments omit lat/lng in `/trushift/my-summary`;
              // fall through to `/trushift/logs` when summary punches lack coords.
              if (mapped.isEmpty || hasCoordinates) {
                return mapped;
              }
            }
          }
        }
      }
    } catch (_) {}

    final uid = int.tryParse(employee.id);
    final data = await apiClient.getLogs(month: monthKey, userId: uid);
    final rawLogs = data['logs'];
    if (rawLogs is! List) return const [];

    final punches = <Punch>[];
    for (final row in rawLogs) {
      if (row is! Map<String, dynamic>) continue;
      if (employee.id.isNotEmpty &&
          employee.id != '0' &&
          row['userId'] != null &&
          row['userId'].toString() != employee.id) {
        continue;
      }

      final punchedAt =
          DateTime.tryParse(row['punchedAt']?.toString() ?? '')?.toLocal();
      if (punchedAt == null) continue;
      if (punchedAt.year != date.year ||
          punchedAt.month != date.month ||
          punchedAt.day != date.day) {
        continue;
      }

      punches.add(_mapLogToPunch(row, punchedAt));
    }

    punches.sort((a, b) => a.timestamp.compareTo(b.timestamp));
    return punches;
  }

  @override
  Future<List<DaySummary>> getMonthSummary(int year, int month) async {
    final monthKey = '$year-${month.toString().padLeft(2, '0')}';

    try {
      final summary = await apiClient.getMySummary(monthKey);
      if (summary['shift'] is Map<String, dynamic>) {
        _parseShiftIntoConfig(summary['shift'] as Map<String, dynamic>);
      }
      final activeOvr = summary['activeOverride'];
      if (activeOvr is Map<String, dynamic>) {
        activeOverrideUuid = activeOvr['uuid']?.toString();
        activeOverrideSiteId = activeOvr['siteId']?.toString();
      } else {
        activeOverrideUuid = null;
        activeOverrideSiteId = null;
      }

      if (summary['days'] is List) {
        final daysList = summary['days'] as List;
        final mapped = <DaySummary>[];
        for (final item in daysList) {
          if (item is! Map<String, dynamic>) continue;
          final dayDt = DateTime.tryParse(item['date']?.toString() ?? '');
          if (dayDt == null) continue;
          final rawPunches = item['punches'] is List
              ? (item['punches'] as List)
                  .whereType<Map<String, dynamic>>()
                  .map((p) {
                  final ts =
                      DateTime.tryParse(p['punchedAt']?.toString() ?? '')
                              ?.toLocal() ??
                          dayDt;
                  return _mapLogToPunch(p, ts);
                }).toList()
              : <Punch>[];
          final sessions = AttendanceLogic.buildSessions(
            rawPunches,
            now: dayDt.year == DateTime.now().year &&
                    dayDt.month == DateTime.now().month &&
                    dayDt.day == DateTime.now().day
                ? DateTime.now()
                : DateTime(dayDt.year, dayDt.month, dayDt.day, 23, 59),
          );
          mapped.add(
            DaySummary(
              date: dayDt,
              sessions: sessions,
              totalWorked: Duration(
                minutes: int.tryParse(item['workedMinutes']?.toString() ?? '') ??
                    0,
              ),
              totalBreak: Duration(
                minutes: int.tryParse(item['breakMinutes']?.toString() ?? '') ??
                    0,
              ),
              status: _parseDayStatus(item['status']?.toString()),
              isLate: item['isLate'] == true,
            ),
          );
        }
        return mapped;
      }
    } catch (_) {}

    // Fallback: self-filtered logs + AttendanceLogic per day
    final uid = int.tryParse(employee.id);
    final data = await apiClient.getLogs(month: monthKey, userId: uid);
    final rawLogs = data['logs'];
    if (rawLogs is! List) return const [];

    final byDay = <int, List<Punch>>{};
    for (final row in rawLogs) {
      if (row is! Map<String, dynamic>) continue;
      if (employee.id.isNotEmpty &&
          employee.id != '0' &&
          row['userId'] != null &&
          row['userId'].toString() != employee.id) {
        continue;
      }
      final punchedAt =
          DateTime.tryParse(row['punchedAt']?.toString() ?? '')?.toLocal();
      if (punchedAt == null ||
          punchedAt.year != year ||
          punchedAt.month != month) {
        continue;
      }
      byDay
          .putIfAbsent(punchedAt.day, () => [])
          .add(_mapLogToPunch(row, punchedAt));
    }

    final summaries = <DaySummary>[];
    final daysInMonth = DateTime(year, month + 1, 0).day;
    for (var day = 1; day <= daysInMonth; day++) {
      final date = DateTime(year, month, day);
      final dayPunches = byDay[day] ?? const [];
      summaries.add(
        AttendanceLogic.calculateDaySummary(dayPunches, _activeConfig, date),
      );
    }
    return summaries;
  }

  @override
  Future<({double latitude, double longitude})> getCurrentPosition() async {
    final loc = await locationService.getCurrentLocation();
    _lastLocationResult = loc;
    return (latitude: loc.latitude, longitude: loc.longitude);
  }

  @override
  Future<Punch> submitPunch({
    required String locationId,
    required PunchType punchType,
    required double latitude,
    required double longitude,
    required double distanceFromCenterM,
    String? selfiePath,
    String? note,
    double? gpsAccuracyMeters,
    DateTime? gpsCapturedAt,
    bool? isMockLocation,
    bool? livenessVerified,
    String? clientRequestId,
    String? deviceId,
    String? appVersion,
    String? overrideRequestUuid,
  }) async {
    if (selfiePath == null || !selfiePath.startsWith('data:image/')) {
      throw const ApiException(
        'A watermarked camera photo is required before submitting attendance.',
      );
    }

    final siteId = int.tryParse(locationId);
    if (siteId == null) {
      throw const ApiException('Invalid assigned site identifier.');
    }

    final created = await apiClient.punchAttendance(
      siteId: siteId,
      latitude: latitude,
      longitude: longitude,
      punchType: punchType == PunchType.punchOut ? 'check_out' : 'check_in',
      photoDataUrl: selfiePath,
      remarks: note,
      gpsAccuracyMeters: gpsAccuracyMeters ?? _lastLocationResult?.accuracyMeters,
      gpsCapturedAt: gpsCapturedAt ?? _lastLocationResult?.capturedAt,
      isMockLocation: isMockLocation ?? _lastLocationResult?.isMocked,
      livenessVerified: livenessVerified,
      clientRequestId: clientRequestId,
      deviceId: deviceId,
      appVersion: appVersion,
      overrideRequestUuid: overrideRequestUuid,
    );

    final punchedAt =
        DateTime.tryParse(created['punchedAt']?.toString() ?? '')?.toLocal() ??
            DateTime.now();

    return Punch(
      id: created['uuid']?.toString() ??
          'punch_${DateTime.now().millisecondsSinceEpoch}',
      employeeId: employee.id,
      locationId: locationId,
      punchType: punchType,
      timestamp: punchedAt,
      latitude: latitude,
      longitude: longitude,
      distanceFromCenterM:
          double.tryParse(created['distanceMeters']?.toString() ?? '') ??
              distanceFromCenterM,
      selfiePath: created['photoUrl']?.toString() ?? selfiePath,
      syncStatus: SyncStatus.synced,
      note: note,
    );
  }

  void _parseShiftIntoConfig(Map<String, dynamic> shift) {
    final startParts = (shift['startTime']?.toString() ?? '09:00').split(':');
    final endParts = (shift['endTime']?.toString() ?? '18:00').split(':');
    final fullHrs =
        double.tryParse(shift['minWorkHoursFullDay']?.toString() ?? '') ?? 8.0;
    final halfHrs =
        double.tryParse(shift['minWorkHoursHalfDay']?.toString() ?? '') ?? 4.0;
    final rawWeeklyOffs = shift['weeklyOffDays'];
    final weeklyOffDays = rawWeeklyOffs is List
        ? rawWeeklyOffs
            .map((e) => int.tryParse(e.toString()) ?? 0)
            .where((d) => d >= 1 && d <= 7)
            .toList()
        : const <int>[];
    _activeConfig = AttendanceConfig(
      shiftStartHour: int.tryParse(startParts.first) ?? 9,
      shiftStartMinute:
          startParts.length > 1 ? (int.tryParse(startParts[1]) ?? 0) : 0,
      shiftEndHour: int.tryParse(endParts.first) ?? 18,
      shiftEndMinute:
          endParts.length > 1 ? (int.tryParse(endParts[1]) ?? 0) : 0,
      gracePeriodMinutes:
          int.tryParse(shift['gracePeriodMins']?.toString() ?? '') ?? 15,
      fullDayMinutes: (fullHrs * 60).round(),
      halfDayMinutes: (halfHrs * 60).round(),
      weeklyOffDays: weeklyOffDays,
    );
  }

  DayStatus _parseDayStatus(String? status) {
    switch (status) {
      case 'present':
        return DayStatus.present;
      case 'late':
        return DayStatus.late;
      case 'half_day':
        return DayStatus.halfDay;
      case 'leave':
      case 'holiday':
        return DayStatus.weeklyOff;
      case 'weekly_off':
        return DayStatus.weeklyOff;
      case 'upcoming':
        return DayStatus.upcoming;
      case 'absent':
      default:
        return DayStatus.absent;
    }
  }

  Punch _mapLogToPunch(Map<String, dynamic> row, DateTime punchedAt) {
    final punchTypeStr = row['punchType']?.toString();
    return Punch(
      id: row['uuid']?.toString() ?? row['id'].toString(),
      employeeId: row['userId']?.toString() ?? employee.id,
      locationId: row['siteId']?.toString() ?? '',
      punchType: punchTypeStr == 'check_out'
          ? PunchType.punchOut
          : PunchType.punchIn,
      timestamp: punchedAt,
      latitude: double.tryParse(row['latitude']?.toString() ?? '') ?? 0.0,
      longitude: double.tryParse(row['longitude']?.toString() ?? '') ?? 0.0,
      distanceFromCenterM:
          double.tryParse(row['distanceMeters']?.toString() ?? '') ?? 0.0,
      selfiePath: row['photoUrl']?.toString(),
      syncStatus: SyncStatus.synced,
      note: row['remarks']?.toString(),
    );
  }
}
