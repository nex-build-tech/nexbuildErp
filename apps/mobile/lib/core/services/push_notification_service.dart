import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;
import 'api_client.dart';
import 'device_metadata_service.dart';

@pragma('vm:entry-point')
Future<void> trushiftFirebaseBackgroundHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
  } catch (_) {}
}

class PushNotificationService {
  PushNotificationService._();
  static final PushNotificationService instance = PushNotificationService._();

  static const String _channelId = 'trushift_attendance';
  static const String _channelName = 'TrueShift Attendance Alerts';
  static const int _reminderNotifId = 9001;

  final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  bool _localInitialized = false;
  bool _fcmAvailable = false;
  String? _currentFcmToken;

  String? get currentFcmToken => _currentFcmToken;
  bool get isFcmAvailable => _fcmAvailable;

  Future<void> initialize({
    void Function(String? route)? onNotificationTap,
  }) async {
    await _initLocalNotifications(onNotificationTap: onNotificationTap);
    await _initFirebaseMessaging(onNotificationTap: onNotificationTap);
  }

  Future<void> _initLocalNotifications({
    void Function(String? route)? onNotificationTap,
  }) async {
    if (_localInitialized) return;
    try {
      tz_data.initializeTimeZones();
      try {
        tz.setLocalLocation(tz.getLocation('Asia/Kolkata'));
      } catch (_) {}

      const androidInit = AndroidInitializationSettings('@drawable/ic_stat_trueshift');
      const iosInit = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      const settings = InitializationSettings(android: androidInit, iOS: iosInit);

      await _localNotifications.initialize(
        settings: settings,
        onDidReceiveNotificationResponse: (NotificationResponse resp) {
          onNotificationTap?.call(resp.payload);
        },
      );

      final androidPlugin =
          _localNotifications.resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin>();
      await androidPlugin?.createNotificationChannel(
        const AndroidNotificationChannel(
          _channelId,
          _channelName,
          description: 'Attendance confirmations, reminders and supervisor alerts',
          importance: Importance.high,
        ),
      );
      _localInitialized = true;
    } catch (_) {
      // Headless widget tests without native plugin bindings
    }
  }

  Future<void> _initFirebaseMessaging({
    void Function(String? route)? onNotificationTap,
  }) async {
    try {
      await Firebase.initializeApp();
      FirebaseMessaging.onBackgroundMessage(trushiftFirebaseBackgroundHandler);

      final messaging = FirebaseMessaging.instance;
      await messaging.setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );

      _currentFcmToken = await messaging.getToken();
      _fcmAvailable = true;

      FirebaseMessaging.onMessage.listen((RemoteMessage message) {
        final notif = message.notification;
        if (notif != null) {
          showLocalAlert(
            title: notif.title ?? 'TrueShift Alert',
            body: notif.body ?? '',
            payload: message.data['route']?.toString(),
          );
        }
      });

      FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
        onNotificationTap?.call(message.data['route']?.toString());
      });
    } catch (e) {
      // Expected until google-services.json / GoogleService-Info.plist is placed.
      _fcmAvailable = false;
      if (kDebugMode) {
        debugPrint('FCM skipped (native Firebase config not added yet): $e');
      }
    }
  }

  Future<void> syncTokenWithBackend(
    ErpApiClient apiClient,
    DeviceMetadataService deviceService,
  ) async {
    if (!apiClient.hasAccessToken) return;
    try {
      final token = _currentFcmToken ??
          (_fcmAvailable ? await FirebaseMessaging.instance.getToken() : null);
      if (token == null || token.isEmpty) return;
      _currentFcmToken = token;
      final meta = await deviceService.load();
      await apiClient.registerFcmToken(
        token: token,
        platform: meta.platform,
        deviceId: meta.deviceId,
        appVersion: meta.appVersion,
      );
    } catch (_) {}
  }

  Future<void> removeTokenFromBackend(ErpApiClient apiClient) async {
    if (!apiClient.hasAccessToken) return;
    try {
      await apiClient.unregisterFcmToken(token: _currentFcmToken);
    } catch (_) {}
  }

  Future<void> showLocalAlert({
    required String title,
    required String body,
    String? payload,
  }) async {
    if (!_localInitialized) return;
    try {
      await _localNotifications.show(
        id: DateTime.now().millisecondsSinceEpoch % 100000,
        title: title,
        body: body,
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            _channelId,
            _channelName,
            importance: Importance.high,
            priority: Priority.high,
            icon: '@drawable/ic_stat_trueshift',
            color: Color(0xFF17365D),
          ),
          iOS: DarwinNotificationDetails(),
        ),
        payload: payload,
      );
    } catch (_) {}
  }

  Future<void> scheduleDailyPunchOutReminder({
    required TimeOfDay time,
    required bool enabled,
  }) async {
    await _initLocalNotifications();
    if (!_localInitialized) return;
    try {
      await _localNotifications.cancel(id: _reminderNotifId);
      if (!enabled) return;

      final now = tz.TZDateTime.now(tz.local);
      var scheduled = tz.TZDateTime(
        tz.local,
        now.year,
        now.month,
        now.day,
        time.hour,
        time.minute,
      );
      if (scheduled.isBefore(now)) {
        scheduled = scheduled.add(const Duration(days: 1));
      }

      await _localNotifications.zonedSchedule(
        id: _reminderNotifId,
        title: 'TrueShift Punch-Out Reminder',
        body: 'Remember to punch out before leaving your assigned work site.',
        scheduledDate: scheduled,
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            _channelId,
            _channelName,
            importance: Importance.high,
            priority: Priority.high,
            icon: '@drawable/ic_stat_trueshift',
            color: Color(0xFF17365D),
          ),
          iOS: DarwinNotificationDetails(),
        ),
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        matchDateTimeComponents: DateTimeComponents.time,
        payload: '/home',
      );
    } catch (_) {}
  }
}
