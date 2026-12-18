import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/services/device_metadata_service.dart';
import '../../../core/services/location_service.dart';
import '../../../core/utils/geo_utils.dart';
import '../../../data/models/punch.dart';
import '../../../data/models/work_location.dart';
import '../../../data/repositories/api_attendance_repository.dart';
import '../../auth/providers/auth_provider.dart';
import '../../home/providers/home_dashboard_provider.dart';
import '../services/camera_service.dart';
import '../services/face_liveness_service.dart';
import '../services/watermark_service.dart';

final cameraServiceProvider = Provider<CameraService>((ref) {
  final auth = ref.watch(authProvider);
  final service = (auth.isLiveErpSession || kReleaseMode)
      ? DeviceCameraService()
      : MockCameraService();
  ref.onDispose(() {
    service.dispose();
  });
  return service;
});

final faceLivenessServiceProvider = Provider<FaceLivenessService>((ref) {
  final service = FaceLivenessService();
  ref.onDispose(() {
    service.dispose();
  });
  return service;
});

final deviceMetadataServiceProvider = Provider<DeviceMetadataService>((ref) {
  return DeviceMetadataService();
});

class PunchState {
  const PunchState({
    this.isVerifying = false,
    this.isCapturing = false,
    this.simulateFailure = false,
    this.failureReason,
    this.failureCanOpenAppSettings = false,
    this.failureCanOpenLocationSettings = false,
    this.lastCreatedPunch,
    this.lastLocation,
    this.lastDistanceMeters,
    this.lastAccuracyMeters,
    this.lastLivenessVerified = false,
    this.lastDeviceLabel,
    this.lastSessionNumber = 1,
    this.watermarkedPreviewBytes,
    this.watermarkedDataUrl,
    this.watermarkTimestamp,
    this.capturedLatitude,
    this.capturedLongitude,
    this.capturedDistanceMeters,
    this.capturedAccuracyMeters,
    this.capturedGpsAt,
    this.livenessVerified = false,
    this.capturedClientRequestId,
    this.capturedDeviceId,
    this.capturedDeviceLabel,
    this.capturedAppVersion,
    this.capturedOverrideUuid,
  });

  final bool isVerifying;
  final bool isCapturing;
  final bool simulateFailure;
  final String? failureReason;
  final bool failureCanOpenAppSettings;
  final bool failureCanOpenLocationSettings;
  final Punch? lastCreatedPunch;
  final WorkLocation? lastLocation;
  final int? lastDistanceMeters;
  final double? lastAccuracyMeters;
  final bool lastLivenessVerified;
  final String? lastDeviceLabel;
  final int lastSessionNumber;

  final Uint8List? watermarkedPreviewBytes;
  final String? watermarkedDataUrl;
  final String? watermarkTimestamp;
  final double? capturedLatitude;
  final double? capturedLongitude;
  final int? capturedDistanceMeters;
  final double? capturedAccuracyMeters;
  final DateTime? capturedGpsAt;
  final bool livenessVerified;
  final String? capturedClientRequestId;
  final String? capturedDeviceId;
  final String? capturedDeviceLabel;
  final String? capturedAppVersion;
  final String? capturedOverrideUuid;

  bool get hasWatermarkedPreview =>
      watermarkedPreviewBytes != null && watermarkedDataUrl != null;

  PunchState copyWith({
    bool? isVerifying,
    bool? isCapturing,
    bool? simulateFailure,
    String? failureReason,
    bool clearFailure = false,
    bool? failureCanOpenAppSettings,
    bool? failureCanOpenLocationSettings,
    Punch? lastCreatedPunch,
    WorkLocation? lastLocation,
    int? lastDistanceMeters,
    double? lastAccuracyMeters,
    bool? lastLivenessVerified,
    String? lastDeviceLabel,
    int? lastSessionNumber,
    Uint8List? watermarkedPreviewBytes,
    String? watermarkedDataUrl,
    String? watermarkTimestamp,
    double? capturedLatitude,
    double? capturedLongitude,
    int? capturedDistanceMeters,
    double? capturedAccuracyMeters,
    DateTime? capturedGpsAt,
    bool? livenessVerified,
    String? capturedClientRequestId,
    String? capturedDeviceId,
    String? capturedDeviceLabel,
    String? capturedAppVersion,
    String? capturedOverrideUuid,
    bool clearPreview = false,
  }) {
    return PunchState(
      isVerifying: isVerifying ?? this.isVerifying,
      isCapturing: isCapturing ?? this.isCapturing,
      simulateFailure: simulateFailure ?? this.simulateFailure,
      failureReason: clearFailure ? null : (failureReason ?? this.failureReason),
      failureCanOpenAppSettings: clearFailure
          ? false
          : (failureCanOpenAppSettings ?? this.failureCanOpenAppSettings),
      failureCanOpenLocationSettings: clearFailure
          ? false
          : (failureCanOpenLocationSettings ??
              this.failureCanOpenLocationSettings),
      lastCreatedPunch: lastCreatedPunch ?? this.lastCreatedPunch,
      lastLocation: lastLocation ?? this.lastLocation,
      lastDistanceMeters: lastDistanceMeters ?? this.lastDistanceMeters,
      lastAccuracyMeters: lastAccuracyMeters ?? this.lastAccuracyMeters,
      lastLivenessVerified: lastLivenessVerified ?? this.lastLivenessVerified,
      lastDeviceLabel: lastDeviceLabel ?? this.lastDeviceLabel,
      lastSessionNumber: lastSessionNumber ?? this.lastSessionNumber,
      watermarkedPreviewBytes: clearPreview
          ? null
          : (watermarkedPreviewBytes ?? this.watermarkedPreviewBytes),
      watermarkedDataUrl: clearPreview
          ? null
          : (watermarkedDataUrl ?? this.watermarkedDataUrl),
      watermarkTimestamp: clearPreview
          ? null
          : (watermarkTimestamp ?? this.watermarkTimestamp),
      capturedLatitude:
          clearPreview ? null : (capturedLatitude ?? this.capturedLatitude),
      capturedLongitude:
          clearPreview ? null : (capturedLongitude ?? this.capturedLongitude),
      capturedDistanceMeters: clearPreview
          ? null
          : (capturedDistanceMeters ?? this.capturedDistanceMeters),
      capturedAccuracyMeters: clearPreview
          ? null
          : (capturedAccuracyMeters ?? this.capturedAccuracyMeters),
      capturedGpsAt:
          clearPreview ? null : (capturedGpsAt ?? this.capturedGpsAt),
      livenessVerified:
          clearPreview ? false : (livenessVerified ?? this.livenessVerified),
      capturedClientRequestId: clearPreview
          ? null
          : (capturedClientRequestId ?? this.capturedClientRequestId),
      capturedDeviceId:
          clearPreview ? null : (capturedDeviceId ?? this.capturedDeviceId),
      capturedDeviceLabel: clearPreview
          ? null
          : (capturedDeviceLabel ?? this.capturedDeviceLabel),
      capturedAppVersion: clearPreview
          ? null
          : (capturedAppVersion ?? this.capturedAppVersion),
      capturedOverrideUuid: clearPreview
          ? null
          : (capturedOverrideUuid ?? this.capturedOverrideUuid),
    );
  }
}

class PunchNotifier extends Notifier<PunchState> {
  @override
  PunchState build() => const PunchState();

  void toggleSimulateFailure() {
    state = state.copyWith(
      simulateFailure: !state.simulateFailure,
      clearFailure: true,
    );
  }

  void clearFailure() {
    state = state.copyWith(clearFailure: true);
  }

  void clearPreview() {
    state = state.copyWith(clearPreview: true, clearFailure: true);
  }

  /// Existing mock capture & verify flow (used in widget tests / OTP demo mode)
  Future<bool> captureAndVerify({
    required PunchType punchType,
    required WorkLocation location,
    required int distanceMeters,
    String? note,
  }) async {
    state = state.copyWith(isVerifying: true, clearFailure: true);

    await Future<void>.delayed(const Duration(milliseconds: 1000));

    if (state.simulateFailure) {
      state = state.copyWith(
        isVerifying: false,
        failureReason:
            'Please ensure good lighting and look directly into the camera.',
      );
      return false;
    }

    final cameraService = ref.read(cameraServiceProvider);
    final selfiePath = await cameraService.takePicture();

    final repo = ref.read(attendanceRepositoryProvider);
    final position = await repo.getCurrentPosition();

    final punch = await repo.submitPunch(
      locationId: location.id,
      punchType: punchType,
      latitude: position.latitude,
      longitude: position.longitude,
      distanceFromCenterM: distanceMeters.toDouble(),
      selfiePath: selfiePath,
      note: note,
    );

    await ref.read(homeDashboardProvider.notifier).refreshDashboard();
    final todayPunches = await repo.getPunchesForDay(DateTime.now());
    final inPunchesCount =
        todayPunches.where((p) => p.punchType == PunchType.punchIn).length;

    state = state.copyWith(
      isVerifying: false,
      lastCreatedPunch: punch,
      lastLocation: location,
      lastDistanceMeters: distanceMeters,
      lastSessionNumber: inPunchesCount > 0 ? inPunchesCount : 1,
      clearFailure: true,
    );

    return true;
  }

  /// Live ERP Step 1: Verify GPS inside geofence, open camera, and stamp watermark
  Future<bool> captureAndWatermarkLive({
    required WorkLocation location,
    required String staffName,
  }) async {
    final auth = ref.read(authProvider);
    if ((auth.isLiveErpSession || kReleaseMode) && !auth.profileCompleted) {
      state = state.copyWith(
        failureReason:
            'Complete your first-login profile setup before marking attendance.',
      );
      return false;
    }

    if (!location.hasCoordinates) {
      state = state.copyWith(
        failureReason:
            'GPS coordinates are not configured for ${location.name}. Attendance cannot be marked.',
      );
      return false;
    }

    state = state.copyWith(isCapturing: true, clearFailure: true);

    try {
      final repo = ref.read(attendanceRepositoryProvider);
      final cameraService = ref.read(cameraServiceProvider);

      // Start camera shutter, GPS verification, and device metadata in parallel
      // so the photo captures immediately on tap rather than waiting for GPS lock.
      Object? cameraError;
      final cameraFuture = cameraService.takePictureBytes().then<Uint8List?>(
        (bytes) => bytes,
        onError: (Object err) {
          cameraError = err;
          return null;
        },
      );
      final metaFuture = ref.read(deviceMetadataServiceProvider).load();

      final pos = await repo.getCurrentPosition();
      final locResult =
          repo is ApiAttendanceRepository ? repo.lastLocationResult : null;
      if (locResult?.isMocked == true) {
        state = state.copyWith(
          isCapturing: false,
          failureReason:
              'Mock GPS location detected. Disable fake GPS apps before marking attendance.',
        );
        return false;
      }

      if (locResult != null &&
          locResult.accuracyMeters > location.maxAccuracyMeters) {
        state = state.copyWith(
          isCapturing: false,
          failureReason:
              'GPS accuracy (±${locResult.accuracyMeters.round()} m) exceeds the ${location.maxAccuracyMeters.round()} m limit. Move outdoors and retry.',
        );
        return false;
      }

      if (locResult?.capturedAt != null &&
          DateTime.now()
                  .toUtc()
                  .difference(locResult!.capturedAt!.toUtc())
                  .inSeconds >
              60) {
        state = state.copyWith(
          isCapturing: false,
          failureReason:
              'GPS location reading is older than 60s. Tap Try Again to capture a fresh GPS fix.',
        );
        return false;
      }

      final dist = GeoUtils.distanceInMeters(
        pos.latitude,
        pos.longitude,
        location.latitude,
        location.longitude,
      );

      final hasOverride = repo is ApiAttendanceRepository &&
          repo.activeOverrideUuid != null &&
          repo.activeOverrideSiteId == location.id;
      final overrideUuid =
          hasOverride ? repo.activeOverrideUuid : null;

      if (location.geofenceEnforced &&
          !hasOverride &&
          dist > location.radiusMeters) {
        state = state.copyWith(
          isCapturing: false,
          failureReason:
              'You are ${dist.round()} m away from ${location.name} (allowed radius: ${location.radiusMeters.round()} m).',
        );
        return false;
      }

      final rawBytes = await cameraFuture;
      if (cameraError != null) {
        throw cameraError!;
      }
      if (rawBytes == null || rawBytes.isEmpty) {
        state = state.copyWith(isCapturing: false);
        return false;
      }

      final liveness = ref.read(faceLivenessServiceProvider);
      final faceValidation = await liveness.validateCapturedBytes(rawBytes);
      if (!faceValidation.valid) {
        state = state.copyWith(
          isCapturing: false,
          failureReason: faceValidation.failureReason ??
              'No clear face detected in selfie. Keep your face inside the oval and retake.',
        );
        return false;
      }

      final meta = await metaFuture;
      final clientReqId =
          '${auth.userId ?? 0}_${DateTime.now().toUtc().microsecondsSinceEpoch}';

      final watermarked = await WatermarkService.applyWatermark(
        rawBytes,
        WatermarkPayload(
          siteName: location.name,
          siteCode: location.code,
          latitude: pos.latitude,
          longitude: pos.longitude,
          distanceMeters: dist,
          accuracyMeters: locResult?.accuracyMeters,
          staffName: staffName,
          tenantName: auth.tenantName,
          capturedAt: DateTime.now(),
        ),
      );

      state = state.copyWith(
        isCapturing: false,
        watermarkedPreviewBytes: watermarked.pngBytes,
        watermarkedDataUrl: watermarked.dataUrl,
        watermarkTimestamp: watermarked.timestampLabel,
        capturedLatitude: pos.latitude,
        capturedLongitude: pos.longitude,
        capturedDistanceMeters: dist.round(),
        capturedAccuracyMeters: locResult?.accuracyMeters,
        capturedGpsAt: locResult?.capturedAt ?? DateTime.now().toUtc(),
        livenessVerified: faceValidation.livenessVerified,
        capturedClientRequestId: clientReqId,
        capturedDeviceId: meta.deviceId,
        capturedDeviceLabel: '${meta.deviceModel} · v${meta.appVersion}',
        capturedAppVersion: meta.appVersion,
        capturedOverrideUuid: overrideUuid,
        clearFailure: true,
      );
      return true;
    } on LocationException catch (e) {
      state = state.copyWith(
        isCapturing: false,
        failureReason: e.message,
        failureCanOpenAppSettings: e.isPermissionDenied,
        failureCanOpenLocationSettings: e.isServiceDisabled,
      );
      return false;
    } on CameraCaptureException catch (e) {
      state = state.copyWith(
        isCapturing: false,
        failureReason: e.message,
        failureCanOpenAppSettings: e.isPermissionDenied,
      );
      return false;
    } catch (e) {
      state = state.copyWith(
        isCapturing: false,
        failureReason: e.toString(),
      );
      return false;
    }
  }

  /// Live ERP Step 2: Submit watermarked photo + GPS to POST /api/v1/trushift/attendance
  Future<bool> submitWatermarkedAttendance({
    required PunchType punchType,
    required WorkLocation location,
    String? note,
  }) async {
    final dataUrl = state.watermarkedDataUrl;
    final lat = state.capturedLatitude;
    final lng = state.capturedLongitude;
    final dist = state.capturedDistanceMeters ?? 0;

    if (dataUrl == null || lat == null || lng == null) {
      state = state.copyWith(
        failureReason: 'Please capture your watermarked photo first.',
      );
      return false;
    }

    state = state.copyWith(isVerifying: true, clearFailure: true);

    try {
      final repo = ref.read(attendanceRepositoryProvider);
      final punch = repo is ApiAttendanceRepository
          ? await repo.submitPunch(
              locationId: location.id,
              punchType: punchType,
              latitude: lat,
              longitude: lng,
              distanceFromCenterM: dist.toDouble(),
              selfiePath: dataUrl,
              note: note,
              gpsAccuracyMeters: state.capturedAccuracyMeters,
              gpsCapturedAt: state.capturedGpsAt,
              isMockLocation: false,
              livenessVerified: state.livenessVerified,
              clientRequestId: state.capturedClientRequestId,
              deviceId: state.capturedDeviceId,
              appVersion: state.capturedAppVersion,
              overrideRequestUuid: state.capturedOverrideUuid,
            )
          : await repo.submitPunch(
              locationId: location.id,
              punchType: punchType,
              latitude: lat,
              longitude: lng,
              distanceFromCenterM: dist.toDouble(),
              selfiePath: dataUrl,
              note: note,
            );

      await ref.read(homeDashboardProvider.notifier).refreshDashboard();
      final todayPunches = await repo.getPunchesForDay(DateTime.now());
      final inCount =
          todayPunches.where((p) => p.punchType == PunchType.punchIn).length;

      state = state.copyWith(
        isVerifying: false,
        lastCreatedPunch: punch,
        lastLocation: location,
        lastDistanceMeters: dist,
        lastAccuracyMeters: state.capturedAccuracyMeters,
        lastLivenessVerified: state.livenessVerified,
        lastDeviceLabel: state.capturedDeviceLabel,
        lastSessionNumber: inCount > 0 ? inCount : 1,
        clearPreview: true,
        clearFailure: true,
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isVerifying: false,
        failureReason: e.toString(),
      );
      return false;
    }
  }
}

final punchProvider = NotifierProvider<PunchNotifier, PunchState>(
  PunchNotifier.new,
);
