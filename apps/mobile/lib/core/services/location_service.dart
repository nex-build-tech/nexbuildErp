import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

class LocationException implements Exception {
  const LocationException(
    this.message, {
    this.isPermissionDenied = false,
    this.isPermanentlyDenied = false,
    this.isServiceDisabled = false,
    this.isTimeout = false,
  });

  final String message;
  final bool isPermissionDenied;
  final bool isPermanentlyDenied;
  final bool isServiceDisabled;
  final bool isTimeout;

  @override
  String toString() => message;
}

class LocationResult {
  const LocationResult({
    required this.latitude,
    required this.longitude,
    required this.accuracyMeters,
    this.isMocked = false,
    this.capturedAt,
  });

  final double latitude;
  final double longitude;
  final double accuracyMeters;
  final bool isMocked;
  final DateTime? capturedAt;
}

abstract class LocationService {
  Future<LocationResult> getCurrentLocation();
}

class GeolocatorLocationService implements LocationService {
  static const int maxLocationAgeSeconds = 60;

  static Future<void> ensurePermissionPrompted() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        await Geolocator.requestPermission();
      }
    } catch (_) {
      // Ignore in widget test bindings where Geolocator platform channel is absent.
    }
  }

  static Future<bool> openLocationSettings() async {
    try {
      return await Geolocator.openLocationSettings();
    } catch (_) {
      return false;
    }
  }

  static Future<bool> openAppSettings() async {
    try {
      return await Geolocator.openAppSettings();
    } catch (_) {
      return false;
    }
  }

  LocationResult _mapPosition(Position position) {
    final ts = position.timestamp;
    final ageSec = DateTime.now().toUtc().difference(ts.toUtc()).inSeconds;
    if (ageSec > maxLocationAgeSeconds) {
      throw const LocationException(
        'GPS reading is too old. Please move slightly outdoors and tap Retry GPS.',
        isTimeout: true,
      );
    }
    return LocationResult(
      latitude: position.latitude,
      longitude: position.longitude,
      accuracyMeters: position.accuracy,
      isMocked: position.isMocked,
      capturedAt: ts.toUtc(),
    );
  }

  @override
  Future<LocationResult> getCurrentLocation() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      throw const LocationException(
        'Location services (GPS) are disabled. Turn on device GPS and tap Retry GPS.',
        isServiceDisabled: true,
      );
    }

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }

    if (permission == LocationPermission.denied) {
      throw const LocationException(
        'Location permission denied. Allow GPS access while using the app to verify your site geofence.',
        isPermissionDenied: true,
      );
    }

    if (permission == LocationPermission.deniedForever) {
      throw const LocationException(
        'Location permission permanently denied. Open App Settings to enable Location access.',
        isPermissionDenied: true,
        isPermanentlyDenied: true,
      );
    }

    final isAndroid =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

    // Fast path: reuse a very recent high-accuracy OS fix (<= 8s old) so
    // shutter capture does not stall waiting on a redundant satellite lock.
    if (isAndroid) {
      try {
        final recent = await Geolocator.getLastKnownPosition();
        if (recent != null &&
            !recent.isMocked &&
            recent.accuracy <= 35.0 &&
            DateTime.now()
                    .toUtc()
                    .difference(recent.timestamp.toUtc())
                    .inSeconds <=
                8) {
          return _mapPosition(recent);
        }
      } catch (_) {}
    }

    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: isAndroid
            ? AndroidSettings(
                accuracy: LocationAccuracy.high,
                timeLimit: const Duration(seconds: 8),
              )
            : const LocationSettings(
                accuracy: LocationAccuracy.high,
                timeLimit: Duration(seconds: 8),
              ),
      );
      return _mapPosition(position);
    } on LocationException {
      rethrow;
    } on PermissionDeniedException {
      throw const LocationException(
        'Location permission denied. Allow GPS access to verify your site geofence.',
        isPermissionDenied: true,
      );
    } on LocationServiceDisabledException {
      throw const LocationException(
        'Location services (GPS) are disabled. Please turn on GPS and try again.',
        isServiceDisabled: true,
      );
    } catch (primaryError) {
      if (isAndroid) {
        try {
          final fallbackPosition = await Geolocator.getCurrentPosition(
            locationSettings: AndroidSettings(
              accuracy: LocationAccuracy.high,
              forceLocationManager: true,
              timeLimit: const Duration(seconds: 6),
            ),
          );
          return _mapPosition(fallbackPosition);
        } on PermissionDeniedException {
          throw const LocationException(
            'Location permission denied. Allow GPS access to verify your site geofence.',
            isPermissionDenied: true,
          );
        } on LocationServiceDisabledException {
          throw const LocationException(
            'Location services (GPS) are disabled. Please turn on GPS and try again.',
            isServiceDisabled: true,
          );
        } catch (_) {}

        try {
          final lastKnown = await Geolocator.getLastKnownPosition();
          if (lastKnown != null &&
              !lastKnown.isMocked &&
              DateTime.now().toUtc().difference(lastKnown.timestamp.toUtc()).inSeconds <=
                  maxLocationAgeSeconds) {
            return _mapPosition(lastKnown);
          }
        } catch (_) {}
      }

      if (primaryError is TimeoutException) {
        throw const LocationException(
          'GPS signal timed out. Step into an open area or enable High Accuracy location, then tap Retry GPS.',
          isTimeout: true,
        );
      }

      throw LocationException(
        'Unable to acquire GPS fix: $primaryError',
      );
    }
  }
}
