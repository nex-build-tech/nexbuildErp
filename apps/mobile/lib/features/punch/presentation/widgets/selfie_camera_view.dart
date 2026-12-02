import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../services/camera_service.dart';
import '../../services/face_liveness_service.dart';
import 'face_oval_guide_painter.dart';

class SelfieCameraView extends StatefulWidget {
  const SelfieCameraView({
    required this.cameraService,
    this.isLiveMode = false,
    this.livenessService,
    this.tenantName,
    super.key,
  });

  final CameraService cameraService;
  final bool isLiveMode;
  final FaceLivenessService? livenessService;
  final String? tenantName;

  @override
  State<SelfieCameraView> createState() => _SelfieCameraViewState();
}

class _SelfieCameraViewState extends State<SelfieCameraView>
    with WidgetsBindingObserver {
  String? _cameraError;
  LiveFaceStatus? _liveStatus;
  DateTime _lastFrameAnalyzed = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.livenessService?.resetSession();
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      if (!widget.cameraService.isInitialized) {
        await widget.cameraService.initialize();
      }
      if (!mounted) return;
      setState(() {
        _cameraError = null;
      });
      _startLivenessStream();
    } on CameraCaptureException catch (e) {
      if (!mounted) return;
      setState(() {
        _cameraError = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _cameraError = 'Unable to open front camera preview.';
      });
    }
  }

  void _startLivenessStream() {
    final svc = widget.cameraService;
    final liveness = widget.livenessService;
    if (svc is! DeviceCameraService || liveness == null) return;
    final ctrl = svc.controller;
    final desc = svc.description;
    if (ctrl == null || desc == null || !ctrl.value.isInitialized) return;
    if (ctrl.value.isStreamingImages) return;

    try {
      ctrl.startImageStream((CameraImage image) async {
        final now = DateTime.now();
        if (now.difference(_lastFrameAnalyzed).inMilliseconds < 240) return;
        _lastFrameAnalyzed = now;

        final status = await liveness.processStreamFrame(image, desc);
        if (!mounted) return;
        if (_liveStatus?.guidance != status.guidance ||
            _liveStatus?.message != status.message ||
            _liveStatus?.livenessPassed != status.livenessPassed) {
          setState(() {
            _liveStatus = status;
          });
        }
      });
    } catch (_) {
      // Streaming is optional on devices that restrict concurrent YUV streams.
    }
  }

  Future<void> _stopStreamQuietly() async {
    final svc = widget.cameraService;
    if (svc is! DeviceCameraService) return;
    final ctrl = svc.controller;
    if (ctrl != null && ctrl.value.isStreamingImages) {
      try {
        await ctrl.stopImageStream();
      } catch (_) {}
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused) {
      _stopStreamQuietly();
    } else if (state == AppLifecycleState.resumed) {
      _initCamera();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _stopStreamQuietly();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final svc = widget.cameraService;
    final deviceCtrl =
        svc is DeviceCameraService && svc.isInitialized ? svc.controller : null;
    final rawBrand = widget.tenantName?.trim() ?? '';
    final brandName = rawBrand.isEmpty ||
            rawBrand.toLowerCase().contains('nexbuild') ||
            rawBrand.toLowerCase() == 'trushift'
        ? 'TrueShift'
        : rawBrand;
    final livenessPassed = _liveStatus?.livenessPassed ?? false;
    final topHint = _cameraError != null
        ? 'Camera unavailable'
        : (_liveStatus?.message ?? 'Keep your face inside the oval');

    return ClipRRect(
      borderRadius: AppSpacing.borderRadiusHeroCard,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // 1. Real Front Camera Preview (live mode) OR Simulated Viewfinder Backdrop
          if (deviceCtrl != null)
            Container(
              color: Colors.black,
              child: FittedBox(
                fit: BoxFit.cover,
                clipBehavior: Clip.hardEdge,
                child: SizedBox(
                  width: 480,
                  child: CameraPreview(deviceCtrl),
                ),
              ),
            )
          else
            Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Color(0xFF0F172A),
                    Color(0xFF1E293B),
                    Color(0xFF0F172A),
                  ],
                ),
              ),
            ),

          if (deviceCtrl == null)
            CustomPaint(
              painter: _ViewfinderGridPainter(),
            ),

          // 2. Dimmed Mask & Amber Oval Guide
          const CustomPaint(
            painter: FaceOvalGuidePainter(),
          ),

          if (_cameraError != null)
            Center(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.78),
                  borderRadius: AppSpacing.borderRadiusCard,
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.6)),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.videocam_off_rounded,
                      color: AppColors.error,
                      size: 32.0,
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      _cameraError!,
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ),

          // 3. Top Hint: Real-time ML Kit guidance OR static oval guide
          Positioned(
            top: 24.0,
            left: 16.0,
            right: 16.0,
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: 6.0,
                ),
                decoration: BoxDecoration(
                  color: livenessPassed
                      ? const Color(0xCC065F46)
                      : Colors.black.withValues(alpha: 0.72),
                  borderRadius: AppSpacing.borderRadiusPill,
                  border: Border.all(
                    color: livenessPassed
                        ? const Color(0xFF34D399)
                        : Colors.white.withValues(alpha: 0.2),
                    width: 1.0,
                  ),
                ),
                child: Text(
                  topHint,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ),

          // 4. Bottom Hint: Blink / Liveness status pill
          Positioned(
            bottom: 40.0,
            left: 16.0,
            right: 16.0,
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.lg,
                  vertical: AppSpacing.sm,
                ),
                decoration: BoxDecoration(
                  color: livenessPassed
                      ? const Color(0xFF10B981)
                      : AppColors.secondary,
                  borderRadius: AppSpacing.borderRadiusPill,
                  boxShadow: [
                    BoxShadow(
                      color: (livenessPassed
                              ? const Color(0xFF10B981)
                              : AppColors.secondary)
                          .withValues(alpha: 0.4),
                      blurRadius: 8.0,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      livenessPassed
                          ? Icons.verified_user_rounded
                          : Icons.remove_red_eye_outlined,
                      size: 16.0,
                      color: livenessPassed
                          ? Colors.white
                          : AppColors.onSecondary,
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    Flexible(
                      child: Text(
                        livenessPassed
                            ? 'Liveness confirmed · Tap shutter'
                            : (widget.isLiveMode
                                ? 'Live Camera · GPS & $brandName Stamp'
                                : "Blink once to confirm it's live"),
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: livenessPassed
                              ? Colors.white
                              : AppColors.onSecondary,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ViewfinderGridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.04)
      ..strokeWidth = 1.0;

    const gridSize = 40.0;
    for (double x = 0; x < size.width; x += gridSize) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), paint);
    }
    for (double y = 0; y < size.height; y += gridSize) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
