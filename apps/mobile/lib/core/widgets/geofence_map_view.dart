import 'dart:io' show Platform;
import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../../app/theme/app_colors.dart';
import '../../app/theme/app_spacing.dart';

/// 1x1 transparent PNG used in headless widget tests so `TileLayer` never attempts
/// live HTTP calls or schedules failing image network requests during `flutter test`.
final Uint8List _kTransparentTilePng = Uint8List.fromList(<int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
]);

class _MemoryBlankTileProvider extends TileProvider {
  _MemoryBlankTileProvider();

  @override
  ImageProvider getImage(TileCoordinates coordinates, TileLayer options) {
    return MemoryImage(_kTransparentTilePng);
  }
}

/// Interactive real OpenStreetMap geofence map displaying the assigned site pin,
/// metered geofence radius ring, live employee GPS position, and optional expand view.
class GeofenceMapView extends StatefulWidget {
  const GeofenceMapView({
    super.key,
    required this.siteLatitude,
    required this.siteLongitude,
    required this.isInside,
    required this.radiusMeters,
    required this.distanceMeters,
    this.hasCoordinates = true,
    this.userLatitude,
    this.userLongitude,
    this.gpsAccuracyMeters,
    this.siteName,
    this.siteCode,
    this.height = 212.0,
    this.interactive = true,
    this.allowExpand = true,
    this.borderRadius,
  });

  final double siteLatitude;
  final double siteLongitude;
  final bool isInside;
  final int radiusMeters;
  final int distanceMeters;
  final bool hasCoordinates;
  final double? userLatitude;
  final double? userLongitude;
  final double? gpsAccuracyMeters;
  final String? siteName;
  final String? siteCode;
  final double height;
  final bool interactive;
  final bool allowExpand;
  final BorderRadius? borderRadius;

  @override
  State<GeofenceMapView> createState() => _GeofenceMapViewState();
}

class _GeofenceMapViewState extends State<GeofenceMapView> {
  final MapController _mapController = MapController();
  bool _mapReady = false;

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  bool get _hasValidSiteCoords =>
      widget.hasCoordinates &&
      widget.siteLatitude.isFinite &&
      widget.siteLongitude.isFinite &&
      (widget.siteLatitude.abs() > 0.0001 ||
          widget.siteLongitude.abs() > 0.0001);

  bool get _hasValidUserCoords =>
      widget.userLatitude != null &&
      widget.userLongitude != null &&
      widget.userLatitude!.isFinite &&
      widget.userLongitude!.isFinite &&
      (widget.userLatitude!.abs() > 0.0001 ||
          widget.userLongitude!.abs() > 0.0001);

  LatLng get _siteLatLng => LatLng(widget.siteLatitude, widget.siteLongitude);

  LatLng? get _userLatLng => _hasValidUserCoords
      ? LatLng(widget.userLatitude!, widget.userLongitude!)
      : null;

  double _initialZoomForRadius(int radiusMeters) {
    if (radiusMeters <= 60) return 17.6;
    if (radiusMeters <= 120) return 16.8;
    if (radiusMeters <= 250) return 16.0;
    if (radiusMeters <= 500) return 15.1;
    if (radiusMeters <= 1000) return 14.2;
    return 13.2;
  }

  void _fitMapCamera() {
    if (!_mapReady || !_hasValidSiteCoords) return;
    final site = _siteLatLng;
    final user = _userLatLng;

    // Fit both site circle and user point when user is reasonably nearby (<= 10 km).
    if (user != null) {
      final metersApart =
          const Distance().as(LengthUnit.Meter, site, user).abs();
      if (metersApart <= 10000 && metersApart > widget.radiusMeters * 0.65) {
        final padDeg = math.max(widget.radiusMeters, 80) / 111000.0;
        final bounds = LatLngBounds.fromPoints([
          LatLng(site.latitude - padDeg, site.longitude - padDeg),
          LatLng(site.latitude + padDeg, site.longitude + padDeg),
          user,
        ]);
        _mapController.fitCamera(
          CameraFit.bounds(
            bounds: bounds,
            padding: const EdgeInsets.fromLTRB(36, 44, 36, 36),
            maxZoom: 17.5,
          ),
        );
        return;
      }
    }

    _mapController.move(
      site,
      _initialZoomForRadius(widget.radiusMeters),
    );
  }

  @override
  void didUpdateWidget(GeofenceMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    final siteChanged =
        (oldWidget.siteLatitude - widget.siteLatitude).abs() > 0.00001 ||
            (oldWidget.siteLongitude - widget.siteLongitude).abs() > 0.00001 ||
            oldWidget.radiusMeters != widget.radiusMeters;
    final userAppeared =
        oldWidget.userLatitude == null && widget.userLatitude != null;
    if (_mapReady && (siteChanged || userAppeared)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _fitMapCamera();
      });
    }
  }

  @override
  void dispose() {
    _mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final effectiveRadius = widget.borderRadius ?? AppSpacing.borderRadiusCard;

    if (!_hasValidSiteCoords) {
      return _UnconfiguredMapFallback(
        height: widget.height,
        borderRadius: effectiveRadius,
        radiusMeters: widget.radiusMeters,
      );
    }

    final site = _siteLatLng;
    final user = _userLatLng;
    final zoneColor = widget.isInside ? AppColors.success : AppColors.primary;
    final userDotColor = widget.isInside ? AppColors.success : AppColors.error;

    return Container(
      height: widget.height,
      width: double.infinity,
      decoration: BoxDecoration(
        color: const Color(0xFFEAF1F8),
        borderRadius: effectiveRadius,
        border: Border.all(color: AppColors.cardBorder, width: 1.0),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: site,
              initialZoom: _initialZoomForRadius(widget.radiusMeters),
              minZoom: 3.0,
              maxZoom: 19.0,
              backgroundColor: const Color(0xFFEAF1F8),
              interactionOptions: InteractionOptions(
                flags: widget.interactive
                    ? (InteractiveFlag.drag |
                        InteractiveFlag.pinchZoom |
                        InteractiveFlag.doubleTapZoom)
                    : InteractiveFlag.none,
              ),
              onMapReady: () {
                _mapReady = true;
                _fitMapCamera();
              },
            ),
            children: [
              if (_isFlutterTest)
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  tileProvider: _MemoryBlankTileProvider(),
                  tileDisplay: const TileDisplay.instantaneous(),
                  userAgentPackageName: 'com.trueshift.trueshift',
                )
              else
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  subdomains: const [],
                  fallbackUrl:
                      'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
                  userAgentPackageName: 'com.trueshift.trueshift',
                  evictErrorTileStrategy: EvictErrorTileStrategy.dispose,
                ),
              CircleLayer(
                circles: [
                  CircleMarker(
                    point: site,
                    radius: math.max(10.0, widget.radiusMeters.toDouble()),
                    useRadiusInMeter: true,
                    color: zoneColor.withValues(alpha: 0.14),
                    borderColor: zoneColor.withValues(alpha: 0.85),
                    borderStrokeWidth: 2.2,
                  ),
                  if (user != null &&
                      widget.gpsAccuracyMeters != null &&
                      widget.gpsAccuracyMeters! > 0)
                    CircleMarker(
                      point: user,
                      radius: widget.gpsAccuracyMeters!.clamp(6.0, 200.0),
                      useRadiusInMeter: true,
                      color: const Color(0xFF2563EB).withValues(alpha: 0.10),
                      borderColor:
                          const Color(0xFF2563EB).withValues(alpha: 0.40),
                      borderStrokeWidth: 1.0,
                    ),
                ],
              ),
              if (user != null && !widget.isInside)
                PolylineLayer(
                  polylines: [
                    Polyline(
                      points: [user, site],
                      color: AppColors.error.withValues(alpha: 0.85),
                      strokeWidth: 2.4,
                      pattern: StrokePattern.dashed(
                        segments: const [8.0, 6.0],
                      ),
                    ),
                  ],
                ),
              MarkerLayer(
                markers: [
                  Marker(
                    point: site,
                    width: 44.0,
                    height: 44.0,
                    child: _SitePinMarker(isInside: widget.isInside),
                  ),
                  if (user != null)
                    Marker(
                      point: user,
                      width: 28.0,
                      height: 28.0,
                      child: _UserGpsMarker(color: userDotColor),
                    ),
                ],
              ),
            ],
          ),

          // Top-left live status badge
          Positioned(
            top: AppSpacing.sm + 2,
            left: AppSpacing.sm + 2,
            child: _MapOverlayPill(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 7.0,
                    height: 7.0,
                    decoration: BoxDecoration(
                      color: user != null
                          ? (widget.isInside
                              ? AppColors.success
                              : AppColors.error)
                          : AppColors.secondary,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 5.0),
                  Text(
                    user != null ? 'Live Map' : 'Site Zone',
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 11.0,
                          color: AppColors.primary,
                        ),
                  ),
                ],
              ),
            ),
          ),

          // Top-right Radius pill
          Positioned(
            top: AppSpacing.sm + 2,
            right: AppSpacing.sm + 2,
            child: _MapOverlayPill(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.radar_rounded,
                    size: 13.0,
                    color: widget.isInside ? AppColors.success : AppColors.primary,
                  ),
                  const SizedBox(width: 4.0),
                  Text(
                    'Radius ${widget.radiusMeters} m',
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 11.0,
                          color: AppColors.primary,
                        ),
                  ),
                ],
              ),
            ),
          ),

          // Bottom-left OpenStreetMap attribution pill
          Positioned(
            bottom: AppSpacing.sm,
            left: AppSpacing.sm + 2,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6.0, vertical: 2.0),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.85),
                borderRadius: BorderRadius.circular(4.0),
              ),
              child: Text(
                '© OpenStreetMap',
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      fontSize: 9.5,
                      color: AppColors.textMuted,
                    ),
              ),
            ),
          ),

          // Bottom-right interactive map controls (Re-center + Expand)
          if (widget.interactive)
            Positioned(
              bottom: AppSpacing.sm,
              right: AppSpacing.sm + 2,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _MapIconButton(
                    tooltip: 'Center map on site',
                    icon: Icons.my_location_rounded,
                    onTap: _fitMapCamera,
                  ),
                  if (widget.allowExpand) ...[
                    const SizedBox(width: 6.0),
                    _MapIconButton(
                      tooltip: 'Expand map',
                      icon: Icons.open_in_full_rounded,
                      onTap: () => _openFullScreenMap(context),
                    ),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }

  void _openFullScreenMap(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (ctx) => Scaffold(
          appBar: AppBar(
            title: Text(widget.siteName ?? 'Site Geofence Map'),
            centerTitle: false,
          ),
          body: Stack(
            children: [
              GeofenceMapView(
                siteLatitude: widget.siteLatitude,
                siteLongitude: widget.siteLongitude,
                isInside: widget.isInside,
                radiusMeters: widget.radiusMeters,
                distanceMeters: widget.distanceMeters,
                hasCoordinates: widget.hasCoordinates,
                userLatitude: widget.userLatitude,
                userLongitude: widget.userLongitude,
                gpsAccuracyMeters: widget.gpsAccuracyMeters,
                siteName: widget.siteName,
                siteCode: widget.siteCode,
                height: double.infinity,
                interactive: true,
                allowExpand: false,
                borderRadius: BorderRadius.zero,
              ),
              Positioned(
                bottom: 20.0,
                left: 16.0,
                right: 16.0,
                child: SafeArea(
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.md,
                      vertical: AppSpacing.sm + 2,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.96),
                      borderRadius: AppSpacing.borderRadiusCard,
                      border: Border.all(color: AppColors.cardBorder),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.12),
                          blurRadius: 12.0,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 36.0,
                          height: 36.0,
                          decoration: BoxDecoration(
                            color: (widget.isInside
                                    ? AppColors.success
                                    : AppColors.error)
                                .withValues(alpha: 0.12),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            widget.isInside
                                ? Icons.verified_rounded
                                : Icons.near_me_rounded,
                            color: widget.isInside
                                ? AppColors.success
                                : AppColors.error,
                            size: 20.0,
                          ),
                        ),
                        const SizedBox(width: AppSpacing.sm + 2),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                widget.siteName ?? 'Assigned Site',
                                style: Theme.of(ctx)
                                    .textTheme
                                    .titleSmall
                                    ?.copyWith(fontWeight: FontWeight.w700),
                                overflow: TextOverflow.ellipsis,
                              ),
                              Text(
                                '${widget.distanceMeters} m from center · Radius ${widget.radiusMeters} m',
                                style: Theme.of(ctx)
                                    .textTheme
                                    .bodySmall
                                    ?.copyWith(color: AppColors.textMuted),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SitePinMarker extends StatelessWidget {
  const _SitePinMarker({required this.isInside});

  final bool isInside;

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: [
        Container(
          width: 34.0,
          height: 34.0,
          decoration: BoxDecoration(
            color: AppColors.primary,
            shape: BoxShape.circle,
            border: Border.all(
              color: isInside ? AppColors.secondary : Colors.white,
              width: 2.5,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.28),
                blurRadius: 6.0,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: const Icon(
            Icons.apartment_rounded,
            size: 17.0,
            color: Colors.white,
          ),
        ),
      ],
    );
  }
}

class _UserGpsMarker extends StatelessWidget {
  const _UserGpsMarker({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 22.0,
      height: 22.0,
      decoration: BoxDecoration(
        color: Colors.white,
        shape: BoxShape.circle,
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.45),
            blurRadius: 8.0,
            spreadRadius: 2.0,
          ),
        ],
      ),
      alignment: Alignment.center,
      child: Container(
        width: 13.0,
        height: 13.0,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
        ),
      ),
    );
  }
}

class _MapOverlayPill extends StatelessWidget {
  const _MapOverlayPill({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9.0, vertical: 4.5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.94),
        borderRadius: AppSpacing.borderRadiusPill,
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 5.0,
            offset: const Offset(0, 1.5),
          ),
        ],
      ),
      child: child,
    );
  }
}

class _MapIconButton extends StatelessWidget {
  const _MapIconButton({
    required this.tooltip,
    required this.icon,
    required this.onTap,
  });

  final String tooltip;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: Colors.white.withValues(alpha: 0.94),
        shape: const CircleBorder(),
        elevation: 2.0,
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: Padding(
            padding: const EdgeInsets.all(7.0),
            child: Icon(
              icon,
              size: 17.0,
              color: AppColors.primary,
            ),
          ),
        ),
      ),
    );
  }
}

class _UnconfiguredMapFallback extends StatelessWidget {
  const _UnconfiguredMapFallback({
    required this.height,
    required this.borderRadius,
    required this.radiusMeters,
  });

  final double height;
  final BorderRadius borderRadius;
  final int radiusMeters;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      width: double.infinity,
      decoration: BoxDecoration(
        color: const Color(0xFFEFF5FB),
        borderRadius: borderRadius,
        border: Border.all(color: AppColors.cardBorder),
      ),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.location_off_rounded,
              size: 32.0,
              color: AppColors.textMuted,
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Site GPS coordinates not configured yet',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.w600,
                  ),
            ),
            const SizedBox(height: 2.0),
            Text(
              'Allowed radius: $radiusMeters m',
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    color: AppColors.textMuted,
                  ),
            ),
          ],
        ),
      ),
    );
  }
}
