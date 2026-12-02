import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';

class DeviceMetadata {
  const DeviceMetadata({
    required this.deviceId,
    required this.deviceModel,
    required this.appVersion,
    required this.platform,
  });

  final String deviceId;
  final String deviceModel;
  final String appVersion;
  final String platform;
}

class DeviceMetadataService {
  DeviceMetadata? _cached;

  Future<DeviceMetadata> load() async {
    if (_cached != null) return _cached!;

    var appVersion = '1.0.0';
    var deviceId = 'unknown-device';
    var deviceModel = 'Mobile Device';
    var platform = 'android';

    try {
      final pkg = await PackageInfo.fromPlatform();
      if (pkg.version.isNotEmpty) {
        appVersion = '${pkg.version}+${pkg.buildNumber}';
      }
    } catch (_) {}

    try {
      final info = DeviceInfoPlugin();
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        platform = 'android';
        final android = await info.androidInfo;
        deviceId = android.id;
        deviceModel = '${android.brand} ${android.model}'.trim();
      } else if (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) {
        platform = 'ios';
        final ios = await info.iosInfo;
        deviceId = ios.identifierForVendor ?? ios.name;
        deviceModel = ios.utsname.machine;
      }
    } catch (_) {}

    _cached = DeviceMetadata(
      deviceId: deviceId,
      deviceModel: deviceModel,
      appVersion: appVersion,
      platform: platform,
    );
    return _cached!;
  }
}
