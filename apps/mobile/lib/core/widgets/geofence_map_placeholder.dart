import 'package:flutter/material.dart';
import 'geofence_map_view.dart';

/// Backward-compatible wrapper around [GeofenceMapView] for showcase/gallery callers
/// that do not supply real site coordinates.
class GeofenceMapPlaceholder extends StatelessWidget {
  const GeofenceMapPlaceholder({
    super.key,
    this.isInside = true,
    this.radiusMeters = 200,
    this.distanceMeters = 42,
    this.height = 190.0,
    this.siteLatitude = 18.5204,
    this.siteLongitude = 73.8567,
    this.userLatitude,
    this.userLongitude,
    this.siteName,
  });

  final bool isInside;
  final int radiusMeters;
  final int distanceMeters;
  final double height;
  final double siteLatitude;
  final double siteLongitude;
  final double? userLatitude;
  final double? userLongitude;
  final String? siteName;

  @override
  Widget build(BuildContext context) {
    final fallbackUserLat = userLatitude ??
        (isInside
            ? siteLatitude + 0.00025
            : siteLatitude + 0.0028);
    final fallbackUserLng = userLongitude ??
        (isInside
            ? siteLongitude + 0.00025
            : siteLongitude + 0.0022);

    return GeofenceMapView(
      siteLatitude: siteLatitude,
      siteLongitude: siteLongitude,
      isInside: isInside,
      radiusMeters: radiusMeters,
      distanceMeters: distanceMeters,
      userLatitude: fallbackUserLat,
      userLongitude: fallbackUserLng,
      siteName: siteName,
      height: height,
    );
  }
}
