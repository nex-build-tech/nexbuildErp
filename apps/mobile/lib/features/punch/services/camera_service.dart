import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

class CameraCaptureException implements Exception {
  const CameraCaptureException(
    this.message, {
    this.isPermissionDenied = false,
    this.isNoCameraAvailable = false,
  });

  final String message;
  final bool isPermissionDenied;
  final bool isNoCameraAvailable;

  @override
  String toString() => message;
}

/// Abstract camera service interface.
abstract class CameraService {
  Future<void> initialize();
  Future<String> takePicture();
  Future<Uint8List?> takePictureBytes();
  Future<void> dispose();
  bool get isInitialized;
}

/// Mock placeholder used only in widget tests and non-production debug OTP demos.
class MockCameraService implements CameraService {
  bool _initialized = false;

  @override
  bool get isInitialized => _initialized;

  @override
  Future<void> initialize() async {
    await Future<void>.delayed(const Duration(milliseconds: 200));
    _initialized = true;
  }

  @override
  Future<String> takePicture() async {
    return 'mock://selfie_${DateTime.now().millisecondsSinceEpoch}.jpg';
  }

  @override
  Future<Uint8List?> takePictureBytes() async => null;

  @override
  Future<void> dispose() async {
    _initialized = false;
  }
}

/// Production live camera controller using Flutter's `camera` plugin
/// (front camera locked, eliminating gallery/file injection spoofing).
class DeviceCameraService implements CameraService {
  CameraController? _controller;
  CameraDescription? _frontCamera;
  bool _isCapturing = false;
  bool _isDisposed = false;

  @override
  bool get isInitialized =>
      !_isDisposed && (_controller?.value.isInitialized ?? false);

  CameraController? get controller => _isDisposed ? null : _controller;

  CameraDescription? get description => _frontCamera;

  @override
  Future<void> initialize() async {
    if (isInitialized) return;
    _isDisposed = false;

    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        throw const CameraCaptureException(
          'No camera hardware available on this device.',
          isNoCameraAvailable: true,
        );
      }

      _frontCamera = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.front,
        orElse: () => cameras.first,
      );

      final ctrl = CameraController(
        _frontCamera!,
        ResolutionPreset.medium,
        enableAudio: false,
        imageFormatGroup: !kIsWeb && defaultTargetPlatform == TargetPlatform.android
            ? ImageFormatGroup.nv21
            : ImageFormatGroup.bgra8888,
      );
      await ctrl.initialize();
      try {
        await ctrl.setFlashMode(FlashMode.off);
      } catch (_) {
        // Front camera may not support flash control on all devices.
      }
      _controller = ctrl;
    } on CameraException catch (e) {
      throw _mapCameraException(e);
    } on PlatformException catch (e) {
      throw CameraCaptureException(
        'Camera initialization failed: ${e.message ?? e.code}',
        isPermissionDenied: e.code.toLowerCase().contains('access'),
      );
    }
  }

  @override
  Future<String> takePicture() async {
    if (!isInitialized) {
      await initialize();
    }
    final ctrl = _controller;
    if (ctrl == null || !ctrl.value.isInitialized) {
      throw const CameraCaptureException('Live camera is not ready yet.');
    }
    if (_isCapturing) {
      throw const CameraCaptureException('Camera capture is already in progress.');
    }
    _isCapturing = true;
    try {
      if (ctrl.value.isStreamingImages) {
        await ctrl.stopImageStream();
      }
      final file = await ctrl.takePicture();
      return file.path;
    } on CameraException catch (e) {
      throw _mapCameraException(e);
    } finally {
      _isCapturing = false;
    }
  }

  @override
  Future<Uint8List?> takePictureBytes() async {
    if (!isInitialized) {
      await initialize();
    }
    final ctrl = _controller;
    if (ctrl == null || !ctrl.value.isInitialized) {
      throw const CameraCaptureException('Live camera is not ready yet.');
    }
    if (_isCapturing) {
      throw const CameraCaptureException('Camera capture is already in progress.');
    }
    _isCapturing = true;
    try {
      if (ctrl.value.isStreamingImages) {
        await ctrl.stopImageStream();
      }
      final file = await ctrl.takePicture();
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty) {
        throw const CameraCaptureException(
          'Captured photo was empty. Please retake your attendance selfie.',
        );
      }
      return bytes;
    } on CameraException catch (e) {
      throw _mapCameraException(e);
    } finally {
      _isCapturing = false;
    }
  }

  CameraCaptureException _mapCameraException(CameraException e) {
    final code = e.code.toLowerCase();
    if (code.contains('access') || code.contains('permission')) {
      return const CameraCaptureException(
        'Camera permission denied. Allow Camera access in App Settings to take your attendance selfie.',
        isPermissionDenied: true,
      );
    }
    if (code.contains('no_camera')) {
      return const CameraCaptureException(
        'No front camera available on this device.',
        isNoCameraAvailable: true,
      );
    }
    return CameraCaptureException(
      e.description ?? 'Camera capture failed (${e.code}).',
    );
  }

  @override
  Future<void> dispose() async {
    _isDisposed = true;
    _isCapturing = false;
    final ctrl = _controller;
    _controller = null;
    if (ctrl != null) {
      try {
        if (ctrl.value.isStreamingImages) {
          await ctrl.stopImageStream();
        }
      } catch (_) {}
      try {
        await ctrl.dispose();
      } catch (_) {}
    }
  }
}
