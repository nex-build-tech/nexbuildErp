import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/services/api_client.dart';
import '../../auth/providers/auth_provider.dart';

class LeaveBalanceItem {
  const LeaveBalanceItem({
    required this.leaveTypeId,
    required this.code,
    required this.name,
    required this.annualQuota,
    required this.usedDays,
    required this.pendingDays,
    required this.remainingDays,
    required this.isPaid,
  });

  final int leaveTypeId;
  final String code;
  final String name;
  final double annualQuota;
  final double usedDays;
  final double pendingDays;
  final double remainingDays;
  final bool isPaid;
}

class LeaveRequestItem {
  const LeaveRequestItem({
    required this.id,
    required this.leaveCode,
    required this.leaveName,
    required this.fromDate,
    required this.toDate,
    required this.daysCount,
    required this.reason,
    required this.status,
    this.halfDayPart,
    this.reviewerNote,
  });

  final int id;
  final String leaveCode;
  final String leaveName;
  final String fromDate;
  final String toDate;
  final double daysCount;
  final String reason;
  final String status;
  final String? halfDayPart;
  final String? reviewerNote;
}

class RegularizationItem {
  const RegularizationItem({
    required this.id,
    required this.attendanceDate,
    required this.reason,
    required this.status,
    this.requestedInTime,
    this.requestedOutTime,
    this.reviewerNote,
  });

  final int id;
  final String attendanceDate;
  final String reason;
  final String status;
  final String? requestedInTime;
  final String? requestedOutTime;
  final String? reviewerNote;
}

class OverrideRequestItem {
  const OverrideRequestItem({
    required this.id,
    required this.punchType,
    required this.reason,
    required this.status,
    this.siteName,
    this.reviewerNote,
  });

  final int id;
  final String punchType;
  final String reason;
  final String status;
  final String? siteName;
  final String? reviewerNote;
}

class HolidayItem {
  const HolidayItem({
    required this.date,
    required this.name,
    this.isOptional = false,
  });

  final String date;
  final String name;
  final bool isOptional;
}

class LeavesState {
  const LeavesState({
    this.isLoading = false,
    this.isSubmitting = false,
    this.errorMessage,
    this.balances = const [],
    this.leaveRequests = const [],
    this.regularizations = const [],
    this.overrideRequests = const [],
    this.holidays = const [],
  });

  final bool isLoading;
  final bool isSubmitting;
  final String? errorMessage;
  final List<LeaveBalanceItem> balances;
  final List<LeaveRequestItem> leaveRequests;
  final List<RegularizationItem> regularizations;
  final List<OverrideRequestItem> overrideRequests;
  final List<HolidayItem> holidays;

  LeavesState copyWith({
    bool? isLoading,
    bool? isSubmitting,
    String? errorMessage,
    bool clearError = false,
    List<LeaveBalanceItem>? balances,
    List<LeaveRequestItem>? leaveRequests,
    List<RegularizationItem>? regularizations,
    List<OverrideRequestItem>? overrideRequests,
    List<HolidayItem>? holidays,
  }) {
    return LeavesState(
      isLoading: isLoading ?? this.isLoading,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      balances: balances ?? this.balances,
      leaveRequests: leaveRequests ?? this.leaveRequests,
      regularizations: regularizations ?? this.regularizations,
      overrideRequests: overrideRequests ?? this.overrideRequests,
      holidays: holidays ?? this.holidays,
    );
  }
}

class LeavesNotifier extends Notifier<LeavesState> {
  @override
  LeavesState build() {
    ref.watch(authProvider.select((a) => '${a.userId}:${a.accessToken}'));
    Future.microtask(loadAll);
    return const LeavesState(isLoading: true);
  }

  Future<void> loadAll() async {
    final auth = ref.read(authProvider);
    if (!auth.isLiveErpSession) {
      state = const LeavesState(
        isLoading: false,
        balances: [
          LeaveBalanceItem(
            leaveTypeId: 1,
            code: 'CL',
            name: 'Casual Leave (Demo)',
            annualQuota: 12,
            usedDays: 2,
            pendingDays: 0,
            remainingDays: 10,
            isPaid: true,
          ),
          LeaveBalanceItem(
            leaveTypeId: 2,
            code: 'SL',
            name: 'Sick Leave (Demo)',
            annualQuota: 8,
            usedDays: 1,
            pendingDays: 0,
            remainingDays: 7,
            isPaid: true,
          ),
        ],
      );
      return;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    final api = ref.read(apiClientProvider);
    final now = DateTime.now();
    final monthKey =
        '${now.year}-${now.month.toString().padLeft(2, '0')}';

    try {
      final results = await Future.wait([
        api.getLeaveBalances(year: now.year),
        api.getLeaveRequests(),
        api.getRegularizations(),
        api.getOverrideRequests(),
        api.getMySummary(monthKey).catchError((_) => <String, dynamic>{}),
      ]);

      final rawBalances = results[0] as List<dynamic>;
      final rawLeaves = results[1] as List<dynamic>;
      final rawRegs = results[2] as List<dynamic>;
      final rawOverrides = results[3] as List<dynamic>;
      final summary = results[4] as Map<String, dynamic>;

      final balances = rawBalances
          .whereType<Map<String, dynamic>>()
          .map((m) => LeaveBalanceItem(
                leaveTypeId: int.tryParse(m['leaveTypeId']?.toString() ?? '') ?? 0,
                code: m['code']?.toString() ?? 'LV',
                name: m['name']?.toString() ?? 'Leave',
                annualQuota: double.tryParse(m['annualQuota']?.toString() ?? '') ?? 0,
                usedDays: double.tryParse(m['usedDays']?.toString() ?? '') ?? 0,
                pendingDays: double.tryParse(m['pendingDays']?.toString() ?? '') ?? 0,
                remainingDays: double.tryParse(m['remainingDays']?.toString() ?? '') ?? 0,
                isPaid: m['isPaid'] != false,
              ))
          .where((b) => b.leaveTypeId > 0)
          .toList();

      final leaves = rawLeaves
          .whereType<Map<String, dynamic>>()
          .map((m) => LeaveRequestItem(
                id: int.tryParse(m['id']?.toString() ?? '') ?? 0,
                leaveCode: m['leaveCode']?.toString() ?? 'LV',
                leaveName: m['leaveName']?.toString() ?? 'Leave Request',
                fromDate: m['fromDate']?.toString() ?? '',
                toDate: m['toDate']?.toString() ?? '',
                daysCount: double.tryParse(m['daysCount']?.toString() ?? '') ?? 1,
                reason: m['reason']?.toString() ?? '',
                status: m['status']?.toString() ?? 'pending',
                halfDayPart: m['halfDayPart']?.toString(),
                reviewerNote: m['reviewerNote']?.toString(),
              ))
          .toList();

      final regs = rawRegs
          .whereType<Map<String, dynamic>>()
          .map((m) => RegularizationItem(
                id: int.tryParse(m['id']?.toString() ?? '') ?? 0,
                attendanceDate: m['attendanceDate']?.toString() ?? '',
                reason: m['reason']?.toString() ?? '',
                status: m['status']?.toString() ?? 'pending',
                requestedInTime: m['requestedInTime']?.toString(),
                requestedOutTime: m['requestedOutTime']?.toString(),
                reviewerNote: m['reviewerNote']?.toString(),
              ))
          .toList();

      final overrides = rawOverrides
          .whereType<Map<String, dynamic>>()
          .map((m) => OverrideRequestItem(
                id: int.tryParse(m['id']?.toString() ?? '') ?? 0,
                punchType: m['punchType']?.toString() ?? 'check_in',
                reason: m['reason']?.toString() ?? '',
                status: m['status']?.toString() ?? 'pending',
                siteName: m['siteName']?.toString(),
                reviewerNote: m['reviewerNote']?.toString(),
              ))
          .toList();

      final rawHolidays = summary['holidays'] is List ? summary['holidays'] as List : const <dynamic>[];
      final holidays = rawHolidays
          .whereType<Map<String, dynamic>>()
          .map((m) => HolidayItem(
                date: m['date']?.toString() ?? '',
                name: m['name']?.toString() ?? 'Holiday',
                isOptional: m['isOptional'] == true,
              ))
          .toList();

      state = state.copyWith(
        isLoading: false,
        balances: balances,
        leaveRequests: leaves,
        regularizations: regs,
        overrideRequests: overrides,
        holidays: holidays,
      );
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.message);
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }

  Future<bool> applyLeave({
    required int leaveTypeId,
    required String fromDate,
    required String toDate,
    String? halfDayPart,
    required String reason,
  }) async {
    final auth = ref.read(authProvider);
    state = state.copyWith(isSubmitting: true, clearError: true);
    if (!auth.isLiveErpSession) {
      await Future<void>.delayed(const Duration(milliseconds: 300));
      state = state.copyWith(isSubmitting: false);
      return true;
    }

    try {
      final api = ref.read(apiClientProvider);
      await api.createLeaveRequest(
        leaveTypeId: leaveTypeId,
        fromDate: fromDate,
        toDate: toDate,
        halfDayPart: halfDayPart,
        reason: reason.trim(),
      );
      await loadAll();
      state = state.copyWith(isSubmitting: false);
      return true;
    } on ApiException catch (e) {
      state = state.copyWith(isSubmitting: false, errorMessage: e.message);
      return false;
    } catch (e) {
      state = state.copyWith(isSubmitting: false, errorMessage: e.toString());
      return false;
    }
  }
}

final leavesProvider = NotifierProvider<LeavesNotifier, LeavesState>(
  LeavesNotifier.new,
);
