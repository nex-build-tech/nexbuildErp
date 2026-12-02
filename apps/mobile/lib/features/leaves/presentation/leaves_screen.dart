import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/widgets/info_card.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/widgets/section_header.dart';
import '../providers/leaves_provider.dart';

class LeavesScreen extends ConsumerWidget {
  const LeavesScreen({super.key});

  String _fmtYmd(DateTime dt) =>
      '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  Future<void> _openApplySheet(BuildContext context, WidgetRef ref, LeavesState state) async {
    if (state.balances.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No leave types configured by your HR admin yet.')),
      );
      return;
    }

    var selectedTypeId = state.balances.first.leaveTypeId;
    var fromDate = DateTime.now();
    var toDate = DateTime.now();
    String? halfDayPart;
    final reasonCtrl = TextEditingController();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final isSingleDay = _fmtYmd(fromDate) == _fmtYmd(toDate);
            return Padding(
              padding: EdgeInsets.only(
                left: AppSpacing.lg,
                right: AppSpacing.lg,
                top: AppSpacing.lg,
                bottom: MediaQuery.of(ctx).viewInsets.bottom + AppSpacing.xl,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Apply for Leave',
                    style: Theme.of(ctx).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  DropdownButtonFormField<int>(
                    initialValue: selectedTypeId,
                    decoration: const InputDecoration(
                      labelText: 'Leave Type',
                      border: OutlineInputBorder(),
                    ),
                    items: state.balances
                        .map((b) => DropdownMenuItem<int>(
                              value: b.leaveTypeId,
                              child: Text('${b.name} (${b.remainingDays.toStringAsFixed(1)} left)'),
                            ))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setModalState(() => selectedTypeId = v);
                    },
                  ),
                  const SizedBox(height: AppSpacing.md),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.date_range_rounded, size: 18),
                          label: Text('From: ${_fmtYmd(fromDate)}'),
                          onPressed: () async {
                            final picked = await showDatePicker(
                              context: ctx,
                              initialDate: fromDate,
                              firstDate: DateTime.now().subtract(const Duration(days: 30)),
                              lastDate: DateTime.now().add(const Duration(days: 365)),
                            );
                            if (picked != null) {
                              setModalState(() {
                                fromDate = picked;
                                if (toDate.isBefore(fromDate)) toDate = fromDate;
                                if (_fmtYmd(fromDate) != _fmtYmd(toDate)) halfDayPart = null;
                              });
                            }
                          },
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.date_range_rounded, size: 18),
                          label: Text('To: ${_fmtYmd(toDate)}'),
                          onPressed: () async {
                            final picked = await showDatePicker(
                              context: ctx,
                              initialDate: toDate,
                              firstDate: fromDate,
                              lastDate: DateTime.now().add(const Duration(days: 365)),
                            );
                            if (picked != null) {
                              setModalState(() {
                                toDate = picked;
                                if (_fmtYmd(fromDate) != _fmtYmd(toDate)) halfDayPart = null;
                              });
                            }
                          },
                        ),
                      ),
                    ],
                  ),
                  if (isSingleDay) ...[
                    const SizedBox(height: AppSpacing.sm),
                    SegmentedButton<String?>(
                      segments: const [
                        ButtonSegment(value: null, label: Text('Full Day')),
                        ButtonSegment(value: 'first_half', label: Text('1st Half')),
                        ButtonSegment(value: 'second_half', label: Text('2nd Half')),
                      ],
                      selected: {halfDayPart},
                      onSelectionChanged: (sel) {
                        setModalState(() => halfDayPart = sel.first);
                      },
                    ),
                  ],
                  const SizedBox(height: AppSpacing.md),
                  TextField(
                    controller: reasonCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Reason',
                      hintText: 'Brief reason for leave...',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: AppSpacing.lg),
                  PrimaryButton(
                    text: 'Submit Leave Application',
                    onPressed: () async {
                      if (reasonCtrl.text.trim().length < 3) {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          const SnackBar(content: Text('Please enter a short reason.')),
                        );
                        return;
                      }
                      final ok = await ref.read(leavesProvider.notifier).applyLeave(
                            leaveTypeId: selectedTypeId,
                            fromDate: _fmtYmd(fromDate),
                            toDate: _fmtYmd(toDate),
                            halfDayPart: halfDayPart,
                            reason: reasonCtrl.text.trim(),
                          );
                      if (ctx.mounted) {
                        Navigator.of(ctx).pop();
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              ok
                                  ? 'Leave application submitted for approval.'
                                  : (ref.read(leavesProvider).errorMessage ??
                                      'Failed to submit leave application.'),
                            ),
                            backgroundColor: ok ? AppColors.success : AppColors.error,
                          ),
                        );
                      }
                    },
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    reasonCtrl.dispose();
  }

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'approved':
        return AppColors.success;
      case 'rejected':
        return AppColors.error;
      default:
        return AppColors.warning;
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final state = ref.watch(leavesProvider);
    final notifier = ref.read(leavesProvider.notifier);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Leaves, Holidays & Requests'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => notifier.loadAll(),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openApplySheet(context, ref, state),
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_rounded),
        label: const Text('Apply Leave'),
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => notifier.loadAll(),
          child: state.isLoading && state.balances.isEmpty
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.all(AppSpacing.screenHorizontal),
                  children: [
                    if (state.errorMessage != null) ...[
                      Container(
                        padding: const EdgeInsets.all(AppSpacing.md),
                        decoration: const BoxDecoration(
                          color: AppColors.errorContainer,
                          borderRadius: AppSpacing.borderRadiusInput,
                        ),
                        child: Text(
                          state.errorMessage!,
                          style: const TextStyle(color: AppColors.error),
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],
                    const SectionHeader(title: 'LEAVE BALANCES'),
                    const SizedBox(height: AppSpacing.xs),
                    if (state.balances.isEmpty)
                      const InfoCard(
                        child: Text('No leave policies assigned yet.'),
                      )
                    else
                      Wrap(
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.sm,
                        children: state.balances.map((b) {
                          return SizedBox(
                            width: (MediaQuery.sizeOf(context).width - 48) / 2,
                            child: InfoCard(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        b.code,
                                        style: theme.textTheme.labelLarge?.copyWith(
                                          color: AppColors.primary,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                      Text(
                                        b.isPaid ? 'Paid' : 'Unpaid',
                                        style: theme.textTheme.labelSmall?.copyWith(
                                          color: AppColors.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    '${b.remainingDays.toStringAsFixed(1)} days left',
                                    style: theme.textTheme.titleMedium?.copyWith(
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  Text(
                                    'Used ${b.usedDays.toStringAsFixed(1)} / ${b.annualQuota.toStringAsFixed(1)}',
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    const SizedBox(height: AppSpacing.lg),
                    const SectionHeader(title: 'MY LEAVE REQUESTS'),
                    const SizedBox(height: AppSpacing.xs),
                    if (state.leaveRequests.isEmpty)
                      const InfoCard(child: Text('No leave applications yet.'))
                    else
                      ...state.leaveRequests.map(
                        (r) => Padding(
                          padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                          child: InfoCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      '${r.leaveName} (${r.daysCount} d)',
                                      style: theme.textTheme.titleSmall?.copyWith(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Chip(
                                      label: Text(r.status.toUpperCase()),
                                      labelStyle: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        color: _statusColor(r.status),
                                      ),
                                      visualDensity: VisualDensity.compact,
                                    ),
                                  ],
                                ),
                                Text(
                                  '${r.fromDate} → ${r.toDate}${r.halfDayPart != null ? ' (${r.halfDayPart})' : ''}',
                                  style: theme.textTheme.bodySmall?.copyWith(
                                    color: AppColors.textMuted,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(r.reason),
                                if (r.reviewerNote != null &&
                                    r.reviewerNote!.isNotEmpty) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    'Supervisor: ${r.reviewerNote}',
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: AppColors.primary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ),
                    const SizedBox(height: AppSpacing.lg),
                    const SectionHeader(title: 'REGULARIZATION & OVERRIDE REQUESTS'),
                    const SizedBox(height: AppSpacing.xs),
                    if (state.regularizations.isEmpty &&
                        state.overrideRequests.isEmpty)
                      const InfoCard(
                        child: Text('No attendance regularizations or overrides submitted.'),
                      ),
                    ...state.regularizations.map(
                      (reg) => Padding(
                        padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                        child: InfoCard(
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Regularization · ${reg.attendanceDate}',
                                      style: theme.textTheme.titleSmall?.copyWith(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Text(
                                      '${reg.requestedInTime ?? '--'} to ${reg.requestedOutTime ?? '--'} · ${reg.reason}',
                                      style: theme.textTheme.bodySmall?.copyWith(
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Text(
                                reg.status.toUpperCase(),
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 11,
                                  color: _statusColor(reg.status),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    ...state.overrideRequests.map(
                      (ovr) => Padding(
                        padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                        child: InfoCard(
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Geofence Override · ${ovr.siteName ?? ovr.punchType}',
                                      style: theme.textTheme.titleSmall?.copyWith(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Text(
                                      ovr.reason,
                                      style: theme.textTheme.bodySmall?.copyWith(
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Text(
                                ovr.status.toUpperCase(),
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 11,
                                  color: _statusColor(ovr.status),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (state.holidays.isNotEmpty) ...[
                      const SizedBox(height: AppSpacing.lg),
                      const SectionHeader(title: 'SITE HOLIDAYS THIS MONTH'),
                      const SizedBox(height: AppSpacing.xs),
                      ...state.holidays.map(
                        (h) => Padding(
                          padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                          child: InfoCard(
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  h.name,
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                Text(
                                  h.date,
                                  style: const TextStyle(color: AppColors.textMuted),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 80),
                  ],
                ),
        ),
      ),
    );
  }
}
