import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/attendance_config.dart';
import '../../../core/services/location_service.dart';
import '../../../core/utils/attendance_logic.dart';
import '../../../core/utils/geo_utils.dart';
import '../../../data/mock/mock_attendance_repository.dart';
import '../../../data/models/day_summary.dart';
import '../../../data/models/employee.dart';
import '../../../data/models/punch.dart';
import '../../../data/models/work_location.dart';
import '../../../data/models/work_session.dart';
import '../../../data/repositories/api_attendance_repository.dart';
import '../../../data/repositories/attendance_repository.dart';
import '../../auth/providers/auth_provider.dart';

final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) {
  final auth = ref.watch(authProvider);
  if (auth.isLiveErpSession || kReleaseMode) {
    return ApiAttendanceRepository(
      apiClient: ref.read(apiClientProvider),
      locationService: ref.read(locationServiceProvider),
      employee: auth.toEmployee(),
    );
  }
  return MockAttendanceRepository();
});

class HomeDashboardState {
  const HomeDashboardState({
    required this.employee,
    required this.assignedLocations,
    required this.selectedLocation,
    required this.todayPunches,
    required this.todaySessions,
    required this.todaySummary,
    required this.isPunchedIn,
    this.lastPunch,
    required this.isInsideGeofence,
    required this.currentDistanceMeters,
    required this.workedTodayLive,
    this.isLoading = false,
    this.isRefreshingLocation = false,
    this.isMockOutside = false,
    this.isApprovalSubmitted = false,
    this.isOfflineMode = false,
    this.isMockLocationDetected = false,
    this.pendingSyncCount = 0,
    this.isProfileIncomplete = false,
    this.hasAssignedSites = true,
    this.siteMissingCoordinates = false,
    this.locationError,
    this.isLocationServiceDisabled = false,
    this.isLocationPermissionDenied = false,
    this.isLocationPermissionPermanentlyDenied = false,
    this.isLocationTimeout = false,
    this.lastLatitude,
    this.lastLongitude,
    this.gpsAccuracyMeters,
  });

  final Employee employee;
  final List<WorkLocation> assignedLocations;
  final WorkLocation selectedLocation;
  final List<Punch> todayPunches;
  final List<WorkSession> todaySessions;
  final DaySummary todaySummary;
  final bool isPunchedIn;
  final Punch? lastPunch;
  final bool isInsideGeofence;
  final int currentDistanceMeters;
  final Duration workedTodayLive;
  final bool isLoading;
  final bool isRefreshingLocation;
  final bool isMockOutside;
  final bool isApprovalSubmitted;
  final bool isOfflineMode;
  final bool isMockLocationDetected;
  final int pendingSyncCount;

  // Live ERP & geofence validation state
  final bool isProfileIncomplete;
  final bool hasAssignedSites;
  final bool siteMissingCoordinates;
  final String? locationError;
  final bool isLocationServiceDisabled;
  final bool isLocationPermissionDenied;
  final bool isLocationPermissionPermanentlyDenied;
  final bool isLocationTimeout;
  final double? lastLatitude;
  final double? lastLongitude;
  final double? gpsAccuracyMeters;

  bool get isAccuracyTooLow =>
      gpsAccuracyMeters != null &&
      gpsAccuracyMeters! > selectedLocation.maxAccuracyMeters;

  bool get isAttendanceBlocked =>
      isProfileIncomplete ||
      !hasAssignedSites ||
      siteMissingCoordinates ||
      locationError != null ||
      !isInsideGeofence ||
      isMockLocationDetected ||
      isAccuracyTooLow;

  bool get isNearBoundary =>
      selectedLocation.geofenceEnforced &&
      !siteMissingCoordinates &&
      hasAssignedSites &&
      (currentDistanceMeters - selectedLocation.radiusMeters).abs() <= 25;

  HomeDashboardState copyWith({
    Employee? employee,
    List<WorkLocation>? assignedLocations,
    WorkLocation? selectedLocation,
    List<Punch>? todayPunches,
    List<WorkSession>? todaySessions,
    DaySummary? todaySummary,
    bool? isPunchedIn,
    Punch? lastPunch,
    bool? isInsideGeofence,
    int? currentDistanceMeters,
    Duration? workedTodayLive,
    bool? isLoading,
    bool? isRefreshingLocation,
    bool? isMockOutside,
    bool? isApprovalSubmitted,
    bool? isOfflineMode,
    bool? isMockLocationDetected,
    int? pendingSyncCount,
    bool? isProfileIncomplete,
    bool? hasAssignedSites,
    bool? siteMissingCoordinates,
    String? locationError,
    bool clearLocationError = false,
    bool? isLocationServiceDisabled,
    bool? isLocationPermissionDenied,
    bool? isLocationPermissionPermanentlyDenied,
    bool? isLocationTimeout,
    double? lastLatitude,
    double? lastLongitude,
    double? gpsAccuracyMeters,
  }) {
    return HomeDashboardState(
      employee: employee ?? this.employee,
      assignedLocations: assignedLocations ?? this.assignedLocations,
      selectedLocation: selectedLocation ?? this.selectedLocation,
      todayPunches: todayPunches ?? this.todayPunches,
      todaySessions: todaySessions ?? this.todaySessions,
      todaySummary: todaySummary ?? this.todaySummary,
      isPunchedIn: isPunchedIn ?? this.isPunchedIn,
      lastPunch: lastPunch ?? this.lastPunch,
      isInsideGeofence: isInsideGeofence ?? this.isInsideGeofence,
      currentDistanceMeters:
          currentDistanceMeters ?? this.currentDistanceMeters,
      workedTodayLive: workedTodayLive ?? this.workedTodayLive,
      isLoading: isLoading ?? this.isLoading,
      isRefreshingLocation: isRefreshingLocation ?? this.isRefreshingLocation,
      isMockOutside: isMockOutside ?? this.isMockOutside,
      isApprovalSubmitted: isApprovalSubmitted ?? this.isApprovalSubmitted,
      isOfflineMode: isOfflineMode ?? this.isOfflineMode,
      isMockLocationDetected:
          isMockLocationDetected ?? this.isMockLocationDetected,
      pendingSyncCount: pendingSyncCount ?? this.pendingSyncCount,
      isProfileIncomplete: isProfileIncomplete ?? this.isProfileIncomplete,
      hasAssignedSites: hasAssignedSites ?? this.hasAssignedSites,
      siteMissingCoordinates:
          siteMissingCoordinates ?? this.siteMissingCoordinates,
      locationError:
          clearLocationError ? null : (locationError ?? this.locationError),
      isLocationServiceDisabled: clearLocationError
          ? false
          : (isLocationServiceDisabled ?? this.isLocationServiceDisabled),
      isLocationPermissionDenied: clearLocationError
          ? false
          : (isLocationPermissionDenied ?? this.isLocationPermissionDenied),
      isLocationPermissionPermanentlyDenied: clearLocationError
          ? false
          : (isLocationPermissionPermanentlyDenied ??
              this.isLocationPermissionPermanentlyDenied),
      isLocationTimeout: clearLocationError
          ? false
          : (isLocationTimeout ?? this.isLocationTimeout),
      lastLatitude: lastLatitude ?? this.lastLatitude,
      lastLongitude: lastLongitude ?? this.lastLongitude,
      gpsAccuracyMeters: gpsAccuracyMeters ?? this.gpsAccuracyMeters,
    );
  }
}

class HomeDashboardNotifier extends Notifier<HomeDashboardState> {
  AttendanceRepository get _repository =>
      ref.read(attendanceRepositoryProvider);
  final AttendanceConfig _config = const AttendanceConfig();
  Timer? _tickerTimer;
  bool _isDisposed = false;

  @override
  HomeDashboardState build() {
    _isDisposed = false;
    final auth = ref.read(authProvider);
    ref.watch(
      authProvider.select(
        (a) => (
          a.isAuthenticated,
          a.isLiveErpSession,
          a.userId,
          a.profileCompleted,
          a.fullName,
        ),
      ),
    );

    ref.onDispose(() {
      _isDisposed = true;
      _tickerTimer?.cancel();
    });

    final initialState = _createInitialState(auth);

    Future.microtask(() {
      if (!_isDisposed) {
        _initDashboard();
        _startLiveTicker();
      }
    });

    return initialState;
  }

  static HomeDashboardState _createInitialState(AuthState auth) {
    final now = DateTime.now();
    if (auth.isLiveErpSession || kReleaseMode) {
      return HomeDashboardState(
        employee: auth.toEmployee(),
        assignedLocations: const [],
        selectedLocation: const WorkLocation(
          id: '0',
          name: 'Loading assigned site...',
          locationType: LocationType.site,
          latitude: 0.0,
          longitude: 0.0,
          radiusMeters: 200.0,
          hasCoordinates: false,
        ),
        todayPunches: const [],
        todaySessions: const [],
        todaySummary: DaySummary(
          date: now,
          sessions: const [],
          totalWorked: Duration.zero,
          totalBreak: Duration.zero,
          status: DayStatus.absent,
        ),
        isPunchedIn: false,
        isInsideGeofence: false,
        currentDistanceMeters: 0,
        workedTodayLive: Duration.zero,
        isLoading: true,
        hasAssignedSites: false,
        siteMissingCoordinates: true,
      );
    }

    const dummyEmp = Employee(
      id: 'emp_0142',
      name: 'Ramesh Patil',
      code: 'EMP-0142',
      role: 'Site Engineer',
      employeeType: EmployeeType.site,
      assignedLocationIds: ['loc_01'],
      shiftStart: '09:00 AM',
      shiftEnd: '06:00 PM',
      phone: '9876543210',
    );
    const dummyLoc = WorkLocation(
      id: 'loc_01',
      name: 'Green Valley – Tower B',
      locationType: LocationType.site,
      latitude: 18.52043,
      longitude: 73.85674,
      radiusMeters: 200.0,
      isPrimary: true,
    );
    return HomeDashboardState(
      employee: dummyEmp,
      assignedLocations: const [dummyLoc],
      selectedLocation: dummyLoc,
      todayPunches: const [],
      todaySessions: const [],
      todaySummary: DaySummary(
        date: now,
        sessions: const [],
        totalWorked: const Duration(hours: 6, minutes: 18),
        totalBreak: const Duration(minutes: 45),
        status: DayStatus.halfDay,
      ),
      isPunchedIn: false,
      isInsideGeofence: true,
      currentDistanceMeters: 42,
      workedTodayLive: const Duration(hours: 6, minutes: 18),
      isLoading: true,
    );
  }

  void _startLiveTicker() {
    _tickerTimer?.cancel();
    _tickerTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (state.isPunchedIn) {
        state = state.copyWith(
          workedTodayLive: state.workedTodayLive + const Duration(seconds: 1),
        );
      }
    });
  }

  Future<void> _initDashboard() async {
    if (_isDisposed) return;
    state = state.copyWith(isLoading: true, clearLocationError: true);
    final auth = ref.read(authProvider);
    final employee = await _repository.getCurrentEmployee();
    if (_isDisposed) return;

    if ((auth.isLiveErpSession || kReleaseMode) && !auth.profileCompleted) {
      state = state.copyWith(
        employee: employee,
        isProfileIncomplete: true,
        isInsideGeofence: false,
        isLoading: false,
      );
      return;
    }

    List<WorkLocation> locations = const [];
    try {
      locations = await _repository.getAssignedLocations();
    } catch (e) {
      if (_isDisposed) return;
      state = state.copyWith(
        employee: employee,
        hasAssignedSites: false,
        isInsideGeofence: false,
        locationError: e.toString(),
        isLoading: false,
      );
      return;
    }
    if (_isDisposed) return;

    if (locations.isEmpty) {
      state = state.copyWith(
        employee: employee,
        assignedLocations: const [],
        hasAssignedSites: false,
        isInsideGeofence: false,
        isProfileIncomplete: false,
        isLoading: false,
      );
      return;
    }

    final selected = locations.firstWhere(
      (loc) => loc.isPrimary,
      orElse: () => locations.first,
    );

    List<Punch> punches = const [];
    try {
      punches = await _repository.getPunchesForDay(DateTime.now());
    } catch (_) {
      punches = const [];
    }
    if (_isDisposed) return;

    final sessions = AttendanceLogic.buildSessions(punches);
    final summary = AttendanceLogic.calculateDaySummary(
      punches,
      _config,
      DateTime.now(),
    );
    final isPunchedIn =
        punches.isNotEmpty && punches.last.punchType == PunchType.punchIn;

    final geoCheck = await _evaluateGeofence(selected);
    if (_isDisposed) return;

    state = state.copyWith(
      employee: employee,
      assignedLocations: locations,
      selectedLocation: selected,
      todayPunches: punches,
      todaySessions: sessions,
      todaySummary: summary,
      isPunchedIn: isPunchedIn,
      lastPunch: punches.isNotEmpty ? punches.last : null,
      isInsideGeofence: geoCheck.isInside,
      currentDistanceMeters: geoCheck.distanceMeters,
      workedTodayLive: summary.totalWorked,
      isMockOutside: _repository.isMockOutsideRadius,
      isProfileIncomplete: false,
      hasAssignedSites: true,
      siteMissingCoordinates: geoCheck.missingCoords,
      locationError: geoCheck.error,
      clearLocationError: geoCheck.error == null,
      isLocationServiceDisabled: geoCheck.isServiceDisabled,
      isLocationPermissionDenied: geoCheck.isPermissionDenied,
      isLocationPermissionPermanentlyDenied: geoCheck.isPermanentlyDenied,
      isLocationTimeout: geoCheck.isTimeout,
      lastLatitude: geoCheck.latitude,
      lastLongitude: geoCheck.longitude,
      gpsAccuracyMeters: geoCheck.accuracy,
      isMockLocationDetected: geoCheck.isMocked,
      isLoading: false,
    );
  }

  Future<
      ({
        bool isInside,
        int distanceMeters,
        bool missingCoords,
        String? error,
        bool isServiceDisabled,
        bool isPermissionDenied,
        bool isPermanentlyDenied,
        bool isTimeout,
        double? latitude,
        double? longitude,
        double? accuracy,
        bool isMocked,
      })> _evaluateGeofence(WorkLocation location) async {
    if (!location.hasCoordinates) {
      return (
        isInside: false,
        distanceMeters: 0,
        missingCoords: true,
        error: null,
        isServiceDisabled: false,
        isPermissionDenied: false,
        isPermanentlyDenied: false,
        isTimeout: false,
        latitude: null,
        longitude: null,
        accuracy: null,
        isMocked: false,
      );
    }

    try {
      final position = await _repository.getCurrentPosition();
      double? accuracy;
      var isMocked = false;
      final repo = _repository;
      if (repo is ApiAttendanceRepository && repo.lastLocationResult != null) {
        accuracy = repo.lastLocationResult!.accuracyMeters;
        isMocked = repo.lastLocationResult!.isMocked;
      }

      final exactDist = GeoUtils.distanceInMeters(
        position.latitude,
        position.longitude,
        location.latitude,
        location.longitude,
      );
      final dist = exactDist.round();
      final hasApprovedOverride = repo is ApiAttendanceRepository &&
          repo.activeOverrideUuid != null &&
          repo.activeOverrideSiteId == location.id;

      return (
        isInside: !location.geofenceEnforced ||
            hasApprovedOverride ||
            exactDist <= location.radiusMeters,
        distanceMeters: dist,
        missingCoords: false,
        error: null,
        isServiceDisabled: false,
        isPermissionDenied: false,
        isPermanentlyDenied: false,
        isTimeout: false,
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: accuracy,
        isMocked: isMocked,
      );
    } on LocationException catch (e) {
      return (
        isInside: false,
        distanceMeters: 0,
        missingCoords: false,
        error: e.message,
        isServiceDisabled: e.isServiceDisabled,
        isPermissionDenied: e.isPermissionDenied,
        isPermanentlyDenied: e.isPermanentlyDenied,
        isTimeout: e.isTimeout,
        latitude: null,
        longitude: null,
        accuracy: null,
        isMocked: false,
      );
    } catch (e) {
      return (
        isInside: false,
        distanceMeters: 0,
        missingCoords: false,
        error: e.toString(),
        isServiceDisabled: false,
        isPermissionDenied: false,
        isPermanentlyDenied: false,
        isTimeout: false,
        latitude: null,
        longitude: null,
        accuracy: null,
        isMocked: false,
      );
    }
  }

  /// Debug toggle: switch between Inside and Outside site radius (Mock mode only)
  Future<void> toggleGeofenceRadius() async {
    if (ref.read(authProvider).isLiveErpSession || kReleaseMode) {
      await refreshLocation();
      return;
    }

    final newOutsideState = !state.isMockOutside;
    _repository.toggleMockRadius(newOutsideState);

    final position = await _repository.getCurrentPosition();
    final dist = GeoUtils.distanceInMeters(
      position.latitude,
      position.longitude,
      state.selectedLocation.latitude,
      state.selectedLocation.longitude,
    ).round();

    final isInside = dist <= state.selectedLocation.radiusMeters;

    state = state.copyWith(
      isMockOutside: newOutsideState,
      isInsideGeofence: isInside,
      currentDistanceMeters: dist,
    );
  }

  /// Debug toggle: switch EmployeeType between site and office
  void toggleEmployeeType() {
    final newType = state.employee.employeeType == EmployeeType.site
        ? EmployeeType.office
        : EmployeeType.site;

    final updatedEmployee = state.employee.copyWith(employeeType: newType);
    if (_repository is MockAttendanceRepository) {
      (_repository as MockAttendanceRepository).updateEmployeeType(newType);
    }

    WorkLocation selected = state.selectedLocation;
    if (newType == EmployeeType.office) {
      selected = state.assignedLocations.firstWhere(
        (loc) => loc.locationType == LocationType.office,
        orElse: () => state.selectedLocation,
      );
    } else {
      selected = state.assignedLocations.firstWhere(
        (loc) => loc.locationType == LocationType.site,
        orElse: () => state.selectedLocation,
      );
    }

    state = state.copyWith(
      employee: updatedEmployee,
      selectedLocation: selected,
    );
  }

  /// Change selected work location
  Future<void> selectLocation(WorkLocation location) async {
    state = state.copyWith(
      selectedLocation: location,
      isRefreshingLocation: true,
      clearLocationError: true,
    );
    final geoCheck = await _evaluateGeofence(location);
    if (_isDisposed) return;

    state = state.copyWith(
      isRefreshingLocation: false,
      isInsideGeofence: geoCheck.isInside,
      currentDistanceMeters: geoCheck.distanceMeters,
      siteMissingCoordinates: geoCheck.missingCoords,
      locationError: geoCheck.error,
      clearLocationError: geoCheck.error == null,
      isLocationServiceDisabled: geoCheck.isServiceDisabled,
      isLocationPermissionDenied: geoCheck.isPermissionDenied,
      isLocationPermissionPermanentlyDenied: geoCheck.isPermanentlyDenied,
      isLocationTimeout: geoCheck.isTimeout,
      lastLatitude: geoCheck.latitude,
      lastLongitude: geoCheck.longitude,
      gpsAccuracyMeters: geoCheck.accuracy,
      isMockLocationDetected: geoCheck.isMocked,
    );
  }

  /// Refreshes GPS location
  Future<void> refreshLocation() async {
    if (_isDisposed) return;
    state = state.copyWith(
      isRefreshingLocation: true,
      clearLocationError: true,
    );

    if (!ref.read(authProvider).isLiveErpSession && !kReleaseMode) {
      await Future<void>.delayed(const Duration(milliseconds: 600));
    }

    if (!state.hasAssignedSites ||
        state.siteMissingCoordinates ||
        state.locationError != null) {
      await _initDashboard();
      if (!_isDisposed) {
        state = state.copyWith(isRefreshingLocation: false);
      }
      return;
    }

    if (_repository is ApiAttendanceRepository && !state.isInsideGeofence) {
      try {
        await _repository.getPunchesForDay(DateTime.now());
      } catch (_) {}
    }

    final geoCheck = await _evaluateGeofence(state.selectedLocation);
    if (_isDisposed) return;

    state = state.copyWith(
      isRefreshingLocation: false,
      isInsideGeofence: geoCheck.isInside,
      currentDistanceMeters: geoCheck.distanceMeters,
      siteMissingCoordinates: geoCheck.missingCoords,
      locationError: geoCheck.error,
      clearLocationError: geoCheck.error == null,
      isLocationServiceDisabled: geoCheck.isServiceDisabled,
      isLocationPermissionDenied: geoCheck.isPermissionDenied,
      isLocationPermissionPermanentlyDenied: geoCheck.isPermanentlyDenied,
      isLocationTimeout: geoCheck.isTimeout,
      lastLatitude: geoCheck.latitude,
      lastLongitude: geoCheck.longitude,
      gpsAccuracyMeters: geoCheck.accuracy,
      isMockLocationDetected: geoCheck.isMocked,
    );
  }

  String? get activeOverrideUuid {
    final repo = _repository;
    if (repo is ApiAttendanceRepository &&
        repo.activeOverrideSiteId == state.selectedLocation.id) {
      return repo.activeOverrideUuid;
    }
    return null;
  }

  /// Submits outside-geofence approval request to backend (or simulates in demo mode).
  Future<void> submitApprovalRequest(
    String reason, {
    PunchType punchType = PunchType.punchIn,
  }) async {
    final repo = _repository;
    if (repo is ApiAttendanceRepository) {
      final siteId = int.tryParse(state.selectedLocation.id);
      if (siteId == null) {
        throw StateError('Invalid site selected for override request.');
      }
      final lat = state.lastLatitude ?? state.selectedLocation.latitude;
      final lng = state.lastLongitude ?? state.selectedLocation.longitude;
      final created = await repo.apiClient.createOverrideRequest(
        siteId: siteId,
        punchType: punchType == PunchType.punchOut ? 'check_out' : 'check_in',
        latitude: lat,
        longitude: lng,
        gpsAccuracyMeters: state.gpsAccuracyMeters,
        reason: reason.trim(),
      );
      if (created['status'] == 'approved' && created['uuid'] != null) {
        repo.activeOverrideUuid = created['uuid']?.toString();
        repo.activeOverrideSiteId = state.selectedLocation.id;
        state = state.copyWith(
          isApprovalSubmitted: true,
          isInsideGeofence: true,
        );
        return;
      }
      state = state.copyWith(isApprovalSubmitted: true);
      return;
    }

    state = state.copyWith(isApprovalSubmitted: true);
    await Future<void>.delayed(const Duration(milliseconds: 400));
  }

  /// Reloads punches, sessions, day summary, and recalculates isPunchedIn
  Future<void> refreshDashboard() async {
    List<Punch> punches = const [];
    try {
      punches = await _repository.getPunchesForDay(DateTime.now());
    } catch (_) {
      punches = state.todayPunches;
    }

    final sessions = AttendanceLogic.buildSessions(punches);
    final summary = AttendanceLogic.calculateDaySummary(
      punches,
      _config,
      DateTime.now(),
    );

    final isPunchedIn =
        punches.isNotEmpty && punches.last.punchType == PunchType.punchIn;

    state = state.copyWith(
      todayPunches: punches,
      todaySessions: sessions,
      todaySummary: summary,
      isPunchedIn: isPunchedIn,
      lastPunch: punches.isNotEmpty ? punches.last : null,
      workedTodayLive: summary.totalWorked,
    );
  }

  /// Direct toggle punch for dashboard testing (mock mode)
  Future<void> togglePunchDirect() async {
    if (state.isAttendanceBlocked) return;

    final newType = state.isPunchedIn ? PunchType.punchOut : PunchType.punchIn;
    final position = await _repository.getCurrentPosition();

    await _repository.submitPunch(
      locationId: state.selectedLocation.id,
      punchType: newType,
      latitude: position.latitude,
      longitude: position.longitude,
      distanceFromCenterM: state.currentDistanceMeters.toDouble(),
      note: newType == PunchType.punchOut ? 'Shift break' : null,
    );

    final punches = await _repository.getPunchesForDay(DateTime.now());
    final sessions = AttendanceLogic.buildSessions(punches);
    final summary = AttendanceLogic.calculateDaySummary(
      punches,
      _config,
      DateTime.now(),
    );

    state = state.copyWith(
      todayPunches: punches,
      todaySessions: sessions,
      todaySummary: summary,
      isPunchedIn: newType == PunchType.punchIn,
      lastPunch: punches.last,
      workedTodayLive: summary.totalWorked,
      pendingSyncCount: state.isOfflineMode ? state.pendingSyncCount + 1 : 0,
    );
  }

  /// Debug toggle: switch between online and offline / low-network mode
  void toggleOfflineMode() {
    final newOffline = !state.isOfflineMode;
    state = state.copyWith(
      isOfflineMode: newOffline,
      pendingSyncCount: newOffline ? (state.isPunchedIn ? 1 : 0) : 0,
    );
  }

  /// Debug toggle: simulate mock location / fake GPS detection
  void toggleMockLocationDetection() {
    state = state.copyWith(
      isMockLocationDetected: !state.isMockLocationDetected,
    );
  }

  /// Debug toggle: simulate proximity near the geofence boundary (185m on 200m radius)
  void simulateNearBoundary() {
    final nearDist = (state.selectedLocation.radiusMeters - 15).round();
    state = state.copyWith(
      currentDistanceMeters: nearDist,
      isInsideGeofence: true,
      isMockOutside: false,
    );
  }
}

final homeDashboardProvider =
    NotifierProvider<HomeDashboardNotifier, HomeDashboardState>(
  HomeDashboardNotifier.new,
);
