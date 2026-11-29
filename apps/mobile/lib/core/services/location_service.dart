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
  });

  final double latitude;
  final double longitude;
  final double accuracyMeters;
  final bool isMocked;
}

abstract class LocationService {
  Future<LocationResult> getCurrentLocation();
}

class GeolocatorLocationService implements LocationService {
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
        'Location permission permanently denied. Open Android App Settings to enable Location access.',
        isPermissionDenied: true,
        isPermanentlyDenied: true,
      );
    }

    final isAndroid =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: isAndroid
            ? AndroidSettings(
                accuracy: LocationAccuracy.high,
                timeLimit: const Duration(seconds: 15),
              )
            : const LocationSettings(
                accuracy: LocationAccuracy.high,
                timeLimit: Duration(seconds: 15),
              ),
      );
      return LocationResult(
        latitude: position.latitude,
        longitude: position.longitude,
        accuracyMeters: position.accuracy,
        isMocked: position.isMocked,
      );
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
      // On Android devices without Play Services or when FusedLocation stalls,
      // retry once using Android's LocationManager before checking a fresh fix.
      if (isAndroid) {
        try {
          final fallbackPosition = await Geolocator.getCurrentPosition(
            locationSettings: AndroidSettings(
              accuracy: LocationAccuracy.high,
              forceLocationManager: true,
              timeLimit: const Duration(seconds: 12),
            ),
          );
          return LocationResult(
            latitude: fallbackPosition.latitude,
            longitude: fallbackPosition.longitude,
            accuracyMeters: fallbackPosition.accuracy,
            isMocked: fallbackPosition.isMocked,
          );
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
              DateTime.now().difference(lastKnown.timestamp).inSeconds <= 90) {
            return LocationResult(
              latitude: lastKnown.latitude,
              longitude: lastKnown.longitude,
              accuracyMeters: lastKnown.accuracy,
              isMocked: lastKnown.isMocked,
            );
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
