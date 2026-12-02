import 'dart:async';
import 'dart:io' show Platform;
import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/widgets/info_card.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../../data/models/punch.dart';
import '../../../../data/models/work_location.dart';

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

class PunchLocationMapSnippet extends StatefulWidget {
  const PunchLocationMapSnippet({
    required this.punches,
    this.location,
    super.key,
  });

  final List<Punch> punches;
  final WorkLocation? location;

  @override
  State<PunchLocationMapSnippet> createState() =>
      _PunchLocationMapSnippetState();
}

class _PunchLocationMapSnippetState extends State<PunchLocationMapSnippet> {
  final MapController _mapController = MapController();
  final StreamController<void> _tileResetController =
      StreamController<void>.broadcast();
  bool _mapReady = false;
  bool _wasTabActive = false;
  bool _hasActivatedOnce = false;

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  static bool _isValidCoord(double lat, double lng) =>
      lat.isFinite &&
      lng.isFinite &&
      (lat.abs() > 0.0001 || lng.abs() > 0.0001);

  List<Punch> get _mappablePunches => widget.punches
      .where((p) => _isValidCoord(p.latitude, p.longitude))
      .toList();

  LatLng? get _siteLatLng {
    final loc = widget.location;
    if (loc != null &&
        loc.hasCoordinates &&
        _isValidCoord(loc.latitude, loc.longitude)) {
      return LatLng(loc.latitude, loc.longitude);
    }
    final validPunches = _mappablePunches;
    if (validPunches.isNotEmpty) {
      return LatLng(validPunches.first.latitude, validPunches.first.longitude);
    }
    return null;
  }

  CameraFit? _buildCameraFit(LatLng? site) {
    if (site == null) return null;
    final radiusMeters = widget.location?.radiusMeters.round() ?? 200;
    final padDeg = math.max(radiusMeters, 80) / 111000.0;
    final pts = <LatLng>[
      LatLng(site.latitude - padDeg, site.longitude - padDeg),
      LatLng(site.latitude + padDeg, site.longitude + padDeg),
      for (final p in _mappablePunches) LatLng(p.latitude, p.longitude),
    ];
    return CameraFit.bounds(
      bounds: LatLngBounds.fromPoints(pts),
      padding: const EdgeInsets.all(28.0),
      maxZoom: 17.5,
    );
  }

  String _dataSignature() {
    final loc = widget.location;
    final punchesSig = _mappablePunches
        .map((p) =>
            '${p.id}:${p.latitude.toStringAsFixed(5)},${p.longitude.toStringAsFixed(5)}')
        .join('|');
    return '${loc?.id}:${loc?.latitude}:${loc?.longitude}:$punchesSig';
  }

  late String _lastSignature = _dataSignature();

  void _fitCamera() {
    if (!_mapReady) return;
    final fit = _buildCameraFit(_siteLatLng);
    if (fit == null) return;
    _mapController.fitCamera(fit);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final isTabActive = TickerMode.valuesOf(context).enabled;
    if (isTabActive) {
      if (!_hasActivatedOnce) {
        _hasActivatedOnce = true;
      } else if (!_wasTabActive) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          _fitCamera();
          if (!_tileResetController.isClosed) {
            _tileResetController.add(null);
          }
        });
      }
    }
    _wasTabActive = isTabActive;
  }

  @override
  void didUpdateWidget(PunchLocationMapSnippet oldWidget) {
    super.didUpdateWidget(oldWidget);
    final nextSig = _dataSignature();
    if (nextSig != _lastSignature) {
      _lastSignature = nextSig;
      if (_mapReady) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          _fitCamera();
          if (!_tileResetController.isClosed) {
            _tileResetController.add(null);
          }
        });
      }
    }
  }

  @override
  void dispose() {
    _tileResetController.close();
    _mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final siteName = widget.location?.name ?? 'Site';
    final radius = widget.location?.radiusMeters.round() ?? 200;
    final siteCenter = _siteLatLng;
    final validPunches = _mappablePunches;
    final allInBounds =
        !widget.punches.any((p) => p.distanceFromCenterM > radius);
    final initialFit = _buildCameraFit(siteCenter);

    return InfoCard(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SectionHeader(
            title: 'PUNCH LOCATIONS',
            subtitle: '$siteName ($radius m geofence)',
            trailing: Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.sm,
                vertical: 3.0,
              ),
              decoration: BoxDecoration(
                color: allInBounds
                    ? AppColors.successContainer
                    : AppColors.warningContainer,
                borderRadius: AppSpacing.borderRadiusPill,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    allInBounds
                        ? Icons.check_circle_rounded
                        : Icons.info_outline_rounded,
                    size: 13.0,
                    color: allInBounds ? AppColors.success : AppColors.warning,
                  ),
                  const SizedBox(width: 4.0),
                  Text(
                    allInBounds ? 'All in bounds' : 'Outside bounds',
                    style: theme.textTheme.labelMedium?.copyWith(
                      color:
                          allInBounds ? AppColors.success : AppColors.warning,
                      fontWeight: FontWeight.w700,
                      fontSize: 11.0,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),

          // Live OpenStreetMap of Today's Punch Coordinates & Site Boundary
          ClipRRect(
            borderRadius: AppSpacing.borderRadiusInput,
            child: Container(
              height: 185.0,
              width: double.infinity,
              decoration: BoxDecoration(
                color: const Color(0xFFEAF1F8),
                border: Border.all(color: AppColors.cardBorder),
                borderRadius: AppSpacing.borderRadiusInput,
              ),
              child: siteCenter == null
                  ? Center(
                      child: Text(
                        'Site GPS coordinates not configured yet',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                    )
                  : (!_hasActivatedOnce && !_isFlutterTest)
                      ? const Center(
                          child: SizedBox(
                            width: 22.0,
                            height: 22.0,
                            child: CircularProgressIndicator(strokeWidth: 2.0),
                          ),
                        )
                      : LayoutBuilder(
                          builder: (context, constraints) {
                            if (constraints.maxWidth <= 0 ||
                                constraints.maxHeight <= 0) {
                              return const SizedBox.shrink();
                            }
                            return Stack(
                              children: [
                                FlutterMap(
                                  mapController: _mapController,
                                  options: MapOptions(
                                    initialCenter: siteCenter,
                                    initialZoom: 16.0,
                                    initialCameraFit: initialFit,
                                    minZoom: 3.0,
                                    maxZoom: 19.0,
                                    backgroundColor: const Color(0xFFEAF1F8),
                                    interactionOptions:
                                        const InteractionOptions(
                                      flags: InteractiveFlag.drag |
                                          InteractiveFlag.pinchZoom |
                                          InteractiveFlag.doubleTapZoom,
                                    ),
                                    onMapReady: () {
                                      _mapReady = true;
                                      _fitCamera();
                                    },
                                  ),
                                  children: [
                                    if (_isFlutterTest)
                                      TileLayer(
                                        urlTemplate:
                                            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                                        tileProvider:
                                            _MemoryBlankTileProvider(),
                                        tileDisplay:
                                            const TileDisplay.instantaneous(),
                                        userAgentPackageName:
                                            'com.trueshift.trueshift',
                                      )
                                    else
                                      TileLayer(
                                        urlTemplate:
                                            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                                        subdomains: const [],
                                        fallbackUrl:
                                            'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
                                        userAgentPackageName:
                                            'com.trueshift.trueshift',
                                        evictErrorTileStrategy:
                                            EvictErrorTileStrategy.dispose,
                                        reset: _tileResetController.stream,
                                      ),
                                    if (widget.location != null &&
                                        widget.location!.hasCoordinates)
                                      CircleLayer(
                                        circles: [
                                          CircleMarker(
                                            point: siteCenter,
                                            radius: math.max(
                                                10.0, radius.toDouble()),
                                            useRadiusInMeter: true,
                                            color: AppColors.success
                                                .withValues(alpha: 0.12),
                                            borderColor: AppColors.success
                                                .withValues(alpha: 0.78),
                                            borderStrokeWidth: 2.0,
                                          ),
                                        ],
                                      ),
                                    MarkerLayer(
                                      markers: [
                                        if (widget.location != null &&
                                            widget.location!.hasCoordinates)
                                          Marker(
                                            point: siteCenter,
                                            width: 30.0,
                                            height: 30.0,
                                            child: Container(
                                              decoration: BoxDecoration(
                                                color: AppColors.primary,
                                                shape: BoxShape.circle,
                                                border: Border.all(
                                                  color: Colors.white,
                                                  width: 2.2,
                                                ),
                                                boxShadow: [
                                                  BoxShadow(
                                                    color: Colors.black
                                                        .withValues(
                                                            alpha: 0.25),
                                                    blurRadius: 5.0,
                                                  ),
                                                ],
                                              ),
                                              child: const Icon(
                                                Icons.apartment_rounded,
                                                size: 14.0,
                                                color: Colors.white,
                                              ),
                                            ),
                                          ),
                                        for (int i = 0;
                                            i < validPunches.length;
                                            i++)
                                          Marker(
                                            point: LatLng(
                                              validPunches[i].latitude,
                                              validPunches[i].longitude,
                                            ),
                                            width: 26.0,
                                            height: 26.0,
                                            child: Tooltip(
                                              message: validPunches[i]
                                                          .punchType ==
                                                      PunchType.punchIn
                                                  ? 'Punch In (${validPunches[i].distanceFromCenterM.round()} m)'
                                                  : 'Punch Out (${validPunches[i].distanceFromCenterM.round()} m)',
                                              child: Container(
                                                decoration: BoxDecoration(
                                                  color: validPunches[i]
                                                              .punchType ==
                                                          PunchType.punchIn
                                                      ? AppColors.success
                                                      : AppColors.error,
                                                  shape: BoxShape.circle,
                                                  border: Border.all(
                                                    color: Colors.white,
                                                    width: 2.2,
                                                  ),
                                                  boxShadow: [
                                                    BoxShadow(
                                                      color: Colors.black
                                                          .withValues(
                                                              alpha: 0.28),
                                                      blurRadius: 4.0,
                                                    ),
                                                  ],
                                                ),
                                                alignment: Alignment.center,
                                                child: Text(
                                                  validPunches[i].punchType ==
                                                          PunchType.punchIn
                                                      ? 'IN'
                                                      : 'OUT',
                                                  style: const TextStyle(
                                                    color: Colors.white,
                                                    fontSize: 7.0,
                                                    fontWeight: FontWeight.w800,
                                                  ),
                                                ),
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                  ],
                                ),
                                Positioned(
                                  bottom: 6.0,
                                  left: 8.0,
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 6.0,
                                      vertical: 2.0,
                                    ),
                                    decoration: BoxDecoration(
                                      color:
                                          Colors.white.withValues(alpha: 0.85),
                                      borderRadius: BorderRadius.circular(4.0),
                                    ),
                                    child: Text(
                                      '© OpenStreetMap',
                                      style:
                                          theme.textTheme.labelSmall?.copyWith(
                                        fontSize: 9.5,
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ),
                                ),
                                Positioned(
                                  bottom: 6.0,
                                  right: 8.0,
                                  child: Tooltip(
                                    message: 'Fit all punch locations',
                                    child: Material(
                                      color:
                                          Colors.white.withValues(alpha: 0.94),
                                      shape: const CircleBorder(),
                                      elevation: 2.0,
                                      child: InkWell(
                                        onTap: _fitCamera,
                                        customBorder: const CircleBorder(),
                                        child: const Padding(
                                          padding: EdgeInsets.all(6.0),
                                          child: Icon(
                                            Icons.my_location_rounded,
                                            size: 16.0,
                                            color: AppColors.primary,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),

          // Legend
          Center(
            child: Wrap(
              alignment: WrapAlignment.center,
              spacing: AppSpacing.lg,
              runSpacing: AppSpacing.xs,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 8.0,
                      height: 8.0,
                      decoration: const BoxDecoration(
                        color: AppColors.success,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 4.0),
                    Text(
                      'Punch In',
                      style: theme.textTheme.bodyMedium?.copyWith(
                        fontSize: 11.5,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 8.0,
                      height: 8.0,
                      decoration: const BoxDecoration(
                        color: AppColors.error,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 4.0),
                    Text(
                      'Punch Out',
                      style: theme.textTheme.bodyMedium?.copyWith(
                        fontSize: 11.5,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 8.0,
                      height: 8.0,
                      decoration: const BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 4.0),
                    Text(
                      'Site Centre',
                      style: theme.textTheme.bodyMedium?.copyWith(
                        fontSize: 11.5,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
