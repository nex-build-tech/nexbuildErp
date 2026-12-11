enum LocationType {
  site,
  office,
}

class WorkLocation {
  const WorkLocation({
    required this.id,
    required this.name,
    required this.locationType,
    required this.latitude,
    required this.longitude,
    required this.radiusMeters,
    this.isPrimary = false,
    this.code,
    this.hasCoordinates = true,
    this.maxAccuracyMeters = 30.0,
    this.allowOfflinePunch = false,
    this.geofenceEnforced = true,
  });

  final String id;
  final String name;
  final LocationType locationType;
  final double latitude;
  final double longitude;
  final double radiusMeters;
  final bool isPrimary;
  final String? code;
  final bool hasCoordinates;
  final double maxAccuracyMeters;
  final bool allowOfflinePunch;
  final bool geofenceEnforced;

  String get typeLabel => locationType == LocationType.site
      ? 'Construction site'
      : 'Office location';

  WorkLocation copyWith({
    String? id,
    String? name,
    LocationType? locationType,
    double? latitude,
    double? longitude,
    double? radiusMeters,
    bool? isPrimary,
    String? code,
    bool? hasCoordinates,
    double? maxAccuracyMeters,
    bool? allowOfflinePunch,
    bool? geofenceEnforced,
  }) {
    return WorkLocation(
      id: id ?? this.id,
      name: name ?? this.name,
      locationType: locationType ?? this.locationType,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      radiusMeters: radiusMeters ?? this.radiusMeters,
      isPrimary: isPrimary ?? this.isPrimary,
      code: code ?? this.code,
      hasCoordinates: hasCoordinates ?? this.hasCoordinates,
      maxAccuracyMeters: maxAccuracyMeters ?? this.maxAccuracyMeters,
      allowOfflinePunch: allowOfflinePunch ?? this.allowOfflinePunch,
      geofenceEnforced: geofenceEnforced ?? this.geofenceEnforced,
    );
  }
}
