import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/services/api_client.dart';
import '../../../../core/utils/date_formatters.dart';
import '../../../../core/widgets/primary_button.dart';
import '../../../../data/repositories/api_attendance_repository.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../home/providers/home_dashboard_provider.dart';
import '../../providers/history_provider.dart';

class RegularizationRequestSheet extends ConsumerStatefulWidget {
  const RegularizationRequestSheet({
    required this.date,
    this.siteId,
    super.key,
  });

  final DateTime date;
  final String? siteId;

  static Future<void> show(
    BuildContext context, {
    required DateTime date,
    String? siteId,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppSpacing.radiusCard),
        ),
      ),
      builder: (context) => RegularizationRequestSheet(
        date: date,
        siteId: siteId,
      ),
    );
  }

  @override
  ConsumerState<RegularizationRequestSheet> createState() =>
      _RegularizationRequestSheetState();
}

class _RegularizationRequestSheetState
    extends ConsumerState<RegularizationRequestSheet> {
  final _noteController = TextEditingController();
  String _selectedReason = 'Forgot to punch out';
  TimeOfDay _requestedInTime = const TimeOfDay(hour: 9, minute: 0);
  TimeOfDay _requestedOutTime = const TimeOfDay(hour: 18, minute: 0);
  bool _isSubmitting = false;
  String? _errorMessage;

  final List<String> _reasons = [
    'Forgot to punch out',
    'Forgot to punch in',
    'Technical / App glitch',
    'Onsite field duty / Yard visit',
    'Missed both In and Out',
  ];

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  String _format24(TimeOfDay t) =>
      '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  Future<void> _pickTime({required bool isInTime}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: isInTime ? _requestedInTime : _requestedOutTime,
    );
    if (picked != null) {
      setState(() {
        if (isInTime) {
          _requestedInTime = picked;
        } else {
          _requestedOutTime = picked;
        }
      });
    }
  }

  Future<void> _handleSubmit() async {
    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });

    final auth = ref.read(authProvider);
    if (!auth.isLiveErpSession) {
      await Future<void>.delayed(const Duration(milliseconds: 400));
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Regularization request submitted for ${DateFormatters.formatDate(widget.date)}',
          ),
          backgroundColor: AppColors.success,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    try {
      final repo = ref.read(attendanceRepositoryProvider);
      final homeState = ref.read(homeDashboardProvider);
      final siteIdStr = widget.siteId ?? homeState.selectedLocation.id;
      final parsedSiteId = int.tryParse(siteIdStr);
      if (parsedSiteId == null || parsedSiteId <= 0) {
        throw const ApiException('No valid assigned site selected.');
      }

      final dateStr =
          '${widget.date.year}-${widget.date.month.toString().padLeft(2, '0')}-${widget.date.day.toString().padLeft(2, '0')}';

      final apiClient = repo is ApiAttendanceRepository
          ? repo.apiClient
          : ref.read(apiClientProvider);

      await apiClient.createRegularization(
        siteId: parsedSiteId,
        attendanceDate: dateStr,
        requestedInTime: _format24(_requestedInTime),
        requestedOutTime: _format24(_requestedOutTime),
        reason: _selectedReason,
        remarks: _noteController.text.trim(),
      );

      await ref.read(historyProvider.notifier).refresh();
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Regularization request submitted for ${DateFormatters.formatDate(widget.date)}',
          ),
          backgroundColor: AppColors.success,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        _errorMessage = e.message;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        _errorMessage = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dateStr = DateFormatters.formatDate(widget.date);

    return Padding(
      padding: EdgeInsets.only(
        left: AppSpacing.lg,
        right: AppSpacing.lg,
        top: AppSpacing.lg,
        bottom: MediaQuery.of(context).viewInsets.bottom + AppSpacing.lg,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Drag handle
          Center(
            child: Container(
              width: 36.0,
              height: 4.0,
              decoration: const BoxDecoration(
                color: AppColors.divider,
                borderRadius: AppSpacing.borderRadiusPill,
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.md),

          // Title & Date
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Request Regularization',
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: AppColors.text,
                    ),
                  ),
                  Text(
                    dateStr,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.textMuted,
                      fontSize: 12.5,
                    ),
                  ),
                ],
              ),
              IconButton(
                icon: const Icon(Icons.close_rounded, size: 20.0),
                onPressed: () => Navigator.of(context).pop(),
                tooltip: 'Close',
              ),
            ],
          ),

          const SizedBox(height: AppSpacing.md),
          const Divider(color: AppColors.divider, height: 1.0),
          const SizedBox(height: AppSpacing.md),

          // Reason Selector
          Text(
            'Reason for Regularization',
            style: theme.textTheme.labelMedium?.copyWith(
              fontWeight: FontWeight.w700,
              color: AppColors.text,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: AppSpacing.borderRadiusInput,
              border: Border.all(color: AppColors.cardBorder),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: _selectedReason,
                isExpanded: true,
                icon: const Icon(Icons.arrow_drop_down_rounded),
                items: _reasons.map((r) {
                  return DropdownMenuItem<String>(
                    value: r,
                    child: Text(
                      r,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        fontSize: 13.5,
                      ),
                    ),
                  );
                }).toList(),
                onChanged: (val) {
                  if (val != null) setState(() => _selectedReason = val);
                },
              ),
            ),
          ),

          const SizedBox(height: AppSpacing.md),

          // Requested Times Row
          if (_errorMessage != null) ...[
            Container(
              padding: const EdgeInsets.all(AppSpacing.sm),
              margin: const EdgeInsets.only(bottom: AppSpacing.sm),
              decoration: const BoxDecoration(
                color: AppColors.errorContainer,
                borderRadius: AppSpacing.borderRadiusInput,
              ),
              child: Text(
                _errorMessage!,
                style: const TextStyle(color: AppColors.error, fontSize: 12.5),
              ),
            ),
          ],
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Requested In Time',
                      style: theme.textTheme.labelMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 4.0),
                    InkWell(
                      onTap: () => _pickTime(isInTime: true),
                      borderRadius: AppSpacing.borderRadiusInput,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.md,
                          vertical: AppSpacing.sm,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: AppSpacing.borderRadiusInput,
                          border: Border.all(color: AppColors.cardBorder),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              _requestedInTime.format(context),
                              style: theme.textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const Icon(Icons.access_time_rounded, size: 16.0),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Requested Out Time',
                      style: theme.textTheme.labelMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 4.0),
                    InkWell(
                      onTap: () => _pickTime(isInTime: false),
                      borderRadius: AppSpacing.borderRadiusInput,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.md,
                          vertical: AppSpacing.sm,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: AppSpacing.borderRadiusInput,
                          border: Border.all(color: AppColors.cardBorder),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              _requestedOutTime.format(context),
                              style: theme.textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const Icon(Icons.access_time_rounded, size: 16.0),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),

          const SizedBox(height: AppSpacing.md),

          // Remarks / Explanation
          Text(
            'Remarks / Notes',
            style: theme.textTheme.labelMedium?.copyWith(
              fontWeight: FontWeight.w700,
              color: AppColors.text,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          TextField(
            controller: _noteController,
            maxLines: 2,
            decoration: InputDecoration(
              hintText: 'Provide additional details for your supervisor...',
              hintStyle: theme.textTheme.bodyMedium?.copyWith(
                color: AppColors.textMuted,
                fontSize: 12.5,
              ),
              filled: true,
              fillColor: AppColors.surface,
              border: const OutlineInputBorder(
                borderRadius: AppSpacing.borderRadiusInput,
                borderSide: BorderSide(color: AppColors.cardBorder),
              ),
              enabledBorder: const OutlineInputBorder(
                borderRadius: AppSpacing.borderRadiusInput,
                borderSide: BorderSide(color: AppColors.cardBorder),
              ),
              focusedBorder: const OutlineInputBorder(
                borderRadius: AppSpacing.borderRadiusInput,
                borderSide: BorderSide(color: AppColors.primary),
              ),
            ),
          ),

          const SizedBox(height: AppSpacing.lg),

          // Submit Button
          PrimaryButton(
            text: 'Submit Regularization Request',
            isLoading: _isSubmitting,
            onPressed: _handleSubmit,
          ),
        ],
      ),
    );
  }
}
