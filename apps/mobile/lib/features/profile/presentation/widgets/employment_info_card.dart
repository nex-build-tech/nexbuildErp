import 'package:flutter/material.dart';
import '../../../../l10n/app_localizations.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/widgets/info_card.dart';
import '../../../../core/widgets/key_value_row.dart';
import '../../../../data/models/employee.dart';

class EmploymentInfoCard extends StatelessWidget {
  const EmploymentInfoCard({
    required this.employee,
    super.key,
  });

  final Employee employee;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context);

    return InfoCard(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      child: Column(
        children: [
          KeyValueRow(
            label: l10n?.shiftTiming ?? 'Shift Timing',
            value: '${employee.shiftStart} – ${employee.shiftEnd}',
          ),
          KeyValueRow(
            label: l10n?.reportingManager ?? 'Reporting Manager',
            value: employee.reportingManager,
          ),
          KeyValueRow(
            label: l10n?.registeredPhone ?? 'Registered Phone',
            value: _formatPhone(employee.phone),
          ),
          KeyValueRow(
            label: l10n?.deviceBinding ?? 'Device Binding',
            showDivider: false,
            valueWidget: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.check_circle_rounded,
                  size: 16.0,
                  color: AppColors.success,
                ),
                const SizedBox(width: AppSpacing.xs),
                Flexible(
                  child: Text(
                    employee.deviceLabel != null &&
                            employee.deviceLabel!.trim().isNotEmpty
                        ? employee.deviceLabel!
                        : (l10n?.boundDevice ?? 'Verified Mobile Device'),
                    textAlign: TextAlign.end,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                      color: AppColors.text,
                      fontSize: 13.0,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _formatPhone(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return 'Not configured';
    if (trimmed.startsWith('+')) return trimmed;
    final digits = trimmed.replaceAll(RegExp(r'\D'), '');
    if (digits.length == 12 && digits.startsWith('91')) {
      return '+$digits';
    }
    if (digits.length == 10) {
      return '+91 $digits';
    }
    return trimmed;
  }
}
