import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/services/push_notification_service.dart';
import '../../../data/models/employee.dart';
import '../../../data/models/work_location.dart';
import '../../../data/repositories/attendance_repository.dart';
import '../../auth/providers/auth_provider.dart';
import '../../home/providers/home_dashboard_provider.dart';

// --- Profile State & Provider ---

class ProfileState {
  const ProfileState({
    required this.employee,
    required this.locations,
    this.isLoading = false,
  });

  final Employee employee;
  final List<WorkLocation> locations;
  final bool isLoading;

  WorkLocation? get primaryLocation {
    try {
      return locations.firstWhere((l) => l.isPrimary);
    } catch (_) {
      return locations.isNotEmpty ? locations.first : null;
    }
  }

  ProfileState copyWith({
    Employee? employee,
    List<WorkLocation>? locations,
    bool? isLoading,
  }) {
    return ProfileState(
      employee: employee ?? this.employee,
      locations: locations ?? this.locations,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class ProfileNotifier extends Notifier<ProfileState> {
  AttendanceRepository get _repository => ref.read(attendanceRepositoryProvider);

  @override
  ProfileState build() {
    ref.watch(attendanceRepositoryProvider);

    const dummyEmp = Employee(
      id: 'emp_0142',
      name: 'Ramesh Patil',
      code: 'EMP-0142',
      role: 'Site Engineer',
      employeeType: EmployeeType.site,
      assignedLocationIds: ['loc_01'],
      shiftStart: '09:00 AM',
      shiftEnd: '06:00 PM',
      phone: '9876543210',
      reportingManager: 'Vikram Shinde (Project Manager)',
    );

    const initialState = ProfileState(
      employee: dummyEmp,
      locations: [],
      isLoading: true,
    );

    Future.microtask(_init);

    return initialState;
  }

  Future<void> _init() async {
    state = state.copyWith(isLoading: true);
    final emp = await _repository.getCurrentEmployee();
    final locs = await _repository.getAssignedLocations();
    if (!ref.mounted) return;
    state = state.copyWith(
      employee: emp,
      locations: locs,
      isLoading: false,
    );
    unawaited(_attachDeviceMetadata(emp));
  }

  Future<void> _attachDeviceMetadata(Employee emp) async {
    try {
      final meta = await ref.read(deviceMetadataProvider).load();
      if (!ref.mounted) return;
      state = state.copyWith(
        employee: emp.copyWith(
          deviceLabel: '${meta.deviceModel} · v${meta.appVersion}',
        ),
      );
    } catch (_) {}
  }

  Future<void> refresh() async {
    await _init();
  }
}

final profileProvider = NotifierProvider<ProfileNotifier, ProfileState>(
  ProfileNotifier.new,
);

// --- Settings State & Provider (Language & Reminder) ---

class SettingsState {
  const SettingsState({
    this.locale = const Locale('en'),
    this.punchOutReminder = const TimeOfDay(hour: 17, minute: 45),
    this.isReminderEnabled = true,
  });

  final Locale locale;
  final TimeOfDay punchOutReminder;
  final bool isReminderEnabled;

  String get languageName => switch (locale.languageCode) {
        'mr' => 'मराठी',
        'hi' => 'हिंदी',
        _ => 'English',
      };

  SettingsState copyWith({
    Locale? locale,
    TimeOfDay? punchOutReminder,
    bool? isReminderEnabled,
  }) {
    return SettingsState(
      locale: locale ?? this.locale,
      punchOutReminder: punchOutReminder ?? this.punchOutReminder,
      isReminderEnabled: isReminderEnabled ?? this.isReminderEnabled,
    );
  }
}

class SettingsNotifier extends Notifier<SettingsState> {
  static const _kLocale = 'trushift_locale';
  static const _kReminderEnabled = 'trushift_reminder_enabled';
  static const _kReminderHour = 'trushift_reminder_hour';
  static const _kReminderMin = 'trushift_reminder_min';

  @override
  SettingsState build() {
    Future.microtask(_loadPersisted);
    return const SettingsState();
  }

  Future<void> _loadPersisted() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final lang = prefs.getString(_kLocale);
      final enabled = prefs.getBool(_kReminderEnabled);
      final hr = prefs.getInt(_kReminderHour);
      final min = prefs.getInt(_kReminderMin);
      if (!ref.mounted) return;
      state = state.copyWith(
        locale: lang != null && lang.isNotEmpty ? Locale(lang) : null,
        isReminderEnabled: enabled,
        punchOutReminder:
            hr != null && min != null ? TimeOfDay(hour: hr, minute: min) : null,
      );
      await PushNotificationService.instance.scheduleDailyPunchOutReminder(
        time: state.punchOutReminder,
        enabled: state.isReminderEnabled,
      );
    } catch (_) {}
  }

  Future<void> _persistAndSchedule() async {
    final currentLocale = state.locale;
    final reminderTime = state.punchOutReminder;
    final reminderEnabled = state.isReminderEnabled;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kLocale, currentLocale.languageCode);
      await prefs.setBool(_kReminderEnabled, reminderEnabled);
      await prefs.setInt(_kReminderHour, reminderTime.hour);
      await prefs.setInt(_kReminderMin, reminderTime.minute);
    } catch (_) {}
    await PushNotificationService.instance.scheduleDailyPunchOutReminder(
      time: reminderTime,
      enabled: reminderEnabled,
    );
  }

  void setLocale(Locale newLocale) {
    state = state.copyWith(locale: newLocale);
    _persistAndSchedule();
  }

  void setPunchOutReminder(TimeOfDay time) {
    state = state.copyWith(punchOutReminder: time, isReminderEnabled: true);
    _persistAndSchedule();
  }

  void toggleReminder(bool enabled) {
    state = state.copyWith(isReminderEnabled: enabled);
    _persistAndSchedule();
  }
}

final settingsProvider = NotifierProvider<SettingsNotifier, SettingsState>(
  SettingsNotifier.new,
);
