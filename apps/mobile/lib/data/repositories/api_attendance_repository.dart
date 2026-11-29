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

  ErpApiClient get _apiClient => apiClient;
  LocationService get _locationService => locationService;
  Employee get _employee => employee;

  LocationResult? _lastLocationResult;
  LocationResult? get lastLocationResult => _lastLocationResult;

  @override
  bool get isMockOutsideRadius => false;

  @override
  void toggleMockRadius(bool outside) {
    // No-op in live API mode
  }

  @override
  Future<Employee> getCurrentEmployee() async {
    return _employee;
  }

  @override
  Future<List<WorkLocation>> getAssignedLocations() async {
    final data = await _apiClient.getAssignedSites();
    final rawSites = data['sites'];
    if (rawSites is! List) return const [];

    final parsed = <WorkLocation>[];
    for (var i = 0; i < rawSites.length; i++) {
      final item = rawSites[i];
      if (item is! Map<String, dynamic>) continue;
      final lat = double.tryParse(item['latitude']?.toString() ?? '');
      final lng = double.tryParse(item['longitude']?.toString() ?? '');
      final hasCoords = item['hasCoordinates'] == true && lat != null && lng != null;
      final radius = double.tryParse(item['geofenceRadius']?.toString() ?? '') ?? 200.0;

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
    final data = await _apiClient.getLogs();
    final rawLogs = data['logs'];
    if (rawLogs is! List) return const [];

    final targetYear = date.year;
    final targetMonth = date.month;
    final targetDay = date.day;

    final punches = <Punch>[];
    for (final row in rawLogs) {
      if (row is! Map<String, dynamic>) continue;
      if (_employee.id.isNotEmpty &&
          _employee.id != '0' &&
          row['userId'] != null &&
          row['userId'].toString() != _employee.id) {
        continue;
      }

      final punchedAt = DateTime.tryParse(row['punchedAt']?.toString() ?? '')?.toLocal();
      if (punchedAt == null) continue;
      if (punchedAt.year != targetYear ||
          punchedAt.month != targetMonth ||
          punchedAt.day != targetDay) {
        continue;
      }

      punches.add(_mapLogToPunch(row, punchedAt));
    }

    punches.sort((a, b) => a.timestamp.compareTo(b.timestamp));
    return punches;
  }

  @override
  Future<List<DaySummary>> getMonthSummary(int year, int month) async {
    final data = await _apiClient.getLogs();
    final rawLogs = data['logs'];
    if (rawLogs is! List) return const [];

    final byDay = <int, List<Punch>>{};
    for (final row in rawLogs) {
      if (row is! Map<String, dynamic>) continue;
      final punchedAt = DateTime.tryParse(row['punchedAt']?.toString() ?? '')?.toLocal();
      if (punchedAt == null || punchedAt.year != year || punchedAt.month != month) {
        continue;
      }
      byDay.putIfAbsent(punchedAt.day, () => []).add(_mapLogToPunch(row, punchedAt));
    }

    final summaries = <DaySummary>[];
    for (final entry in byDay.entries) {
      final dayPunches = entry.value..sort((a, b) => a.timestamp.compareTo(b.timestamp));
      final sessions = AttendanceLogic.buildSessions(dayPunches);
      var totalWorked = Duration.zero;
      for (final s in sessions) {
        totalWorked += s.duration;
      }
      final status = totalWorked.inHours >= 8
          ? DayStatus.present
          : (totalWorked.inHours >= 4 ? DayStatus.halfDay : DayStatus.absent);
      summaries.add(
        DaySummary(
          date: DateTime(year, month, entry.key),
          sessions: sessions,
          totalWorked: totalWorked,
          totalBreak: Duration.zero,
          status: status,
        ),
      );
    }
    return summaries;
  }

  @override
  Future<({double latitude, double longitude})> getCurrentPosition() async {
    final loc = await _locationService.getCurrentLocation();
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

    final created = await _apiClient.punchAttendance(
      siteId: siteId,
      latitude: latitude,
      longitude: longitude,
      punchType: punchType == PunchType.punchOut ? 'check_out' : 'check_in',
      photoDataUrl: selfiePath,
      remarks: note,
    );

    final punchedAt =
        DateTime.tryParse(created['punchedAt']?.toString() ?? '')?.toLocal() ??
            DateTime.now();

    return Punch(
      id: created['uuid']?.toString() ?? 'punch_${DateTime.now().millisecondsSinceEpoch}',
      employeeId: _employee.id,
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

  Punch _mapLogToPunch(Map<String, dynamic> row, DateTime punchedAt) {
    final punchTypeStr = row['punchType']?.toString();
    return Punch(
      id: row['uuid']?.toString() ?? row['id'].toString(),
      employeeId: row['userId']?.toString() ?? _employee.id,
      locationId: row['siteId']?.toString() ?? '',
      punchType:
          punchTypeStr == 'check_out' ? PunchType.punchOut : PunchType.punchIn,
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
