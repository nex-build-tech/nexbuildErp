import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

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

class DeviceCameraService implements CameraService {
  DeviceCameraService({ImagePicker? picker})
      : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;
  bool _initialized = false;
  bool _isCapturing = false;

  @override
  bool get isInitialized => _initialized;

  @override
  Future<void> initialize() async {
    _initialized = true;
  }

  @override
  Future<String> takePicture() async {
    final file = await _pickCameraFile();
    if (file == null) {
      throw const CameraCaptureException('Camera capture was cancelled.');
    }
    return file.path;
  }

  @override
  Future<Uint8List?> takePictureBytes() async {
    final file = await _pickCameraFile();
    if (file == null) {
      return null;
    }
    final bytes = await file.readAsBytes();
    if (bytes.isEmpty) {
      throw const CameraCaptureException(
        'Captured photo was empty. Please retake your attendance selfie.',
      );
    }
    return bytes;
  }

  Future<XFile?> _pickCameraFile() async {
    if (_isCapturing) {
      throw const CameraCaptureException(
        'Camera is already open. Please finish or cancel the current capture.',
      );
    }
    _isCapturing = true;
    try {
      final file = await _picker.pickImage(
        source: ImageSource.camera,
        preferredCameraDevice: CameraDevice.front,
        maxWidth: 1080,
        maxHeight: 1440,
        imageQuality: 85,
      );
      if (file != null) {
        return file;
      }

      // Recover photo if Android killed and recreated the Flutter activity
      // while the system camera app was active on low-memory devices.
      try {
        final lost = await _picker.retrieveLostData();
        if (!lost.isEmpty) {
          if (lost.file != null) {
            return lost.file;
          }
          if (lost.exception != null) {
            throw _mapPlatformException(lost.exception!);
          }
        }
      } on CameraCaptureException {
        rethrow;
      } catch (_) {
        // No pending lost data
      }

      return null;
    } on PlatformException catch (e) {
      throw _mapPlatformException(e);
    } finally {
      _isCapturing = false;
    }
  }

  CameraCaptureException _mapPlatformException(PlatformException e) {
    switch (e.code) {
      case 'camera_access_denied':
        return const CameraCaptureException(
          'Camera permission denied. Allow Camera access in Android App Settings to capture your attendance photo.',
          isPermissionDenied: true,
        );
      case 'no_available_camera':
        return const CameraCaptureException(
          'No camera app or camera hardware is available on this device.',
          isNoCameraAvailable: true,
        );
      case 'already_active':
        return const CameraCaptureException(
          'Camera request is already active. Please try again.',
        );
      default:
        return CameraCaptureException(
          'Camera capture failed: ${e.message ?? e.code}',
        );
    }
  }

  @override
  Future<void> dispose() async {
    _isCapturing = false;
    _initialized = false;
  }
}
