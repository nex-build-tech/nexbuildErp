import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/services/location_service.dart';
import '../../../core/utils/date_formatters.dart';
import '../../../core/widgets/avatar_initials.dart';
import '../../../core/widgets/trueshift_logo.dart';
import '../../../data/models/employee.dart';
import '../../auth/providers/auth_provider.dart';
import '../providers/home_dashboard_provider.dart';
import 'widgets/boundary_proximity_banner.dart';
import 'widgets/geofence_card.dart';
import 'widgets/mock_location_alert.dart';
import 'widgets/offline_notice_banner.dart';
import 'widgets/outside_site_alert.dart';
import 'widgets/status_hero_card.dart';
import 'widgets/todays_sessions_preview.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({
    super.key,
    this.onPunchPressed,
  });

  final VoidCallback? onPunchPressed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final authState = ref.watch(authProvider);
    final state = ref.watch(homeDashboardProvider);
    final notifier = ref.read(homeDashboardProvider.notifier);
    final isLiveOrRelease = kReleaseMode || authState.isLiveErpSession;

    final now = DateTime.now();
    final dateStr = DateFormatters.formatDate(now);
    final greeting = DateFormatters.getGreeting(now, state.employee.name.split(' ').first);

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 74.0,
        titleSpacing: AppSpacing.screenHorizontal,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            const TrueShiftLogo(
              size: 21.0,
              variant: TrueShiftLogoVariant.wordmarkPrimary,
            ),
            const SizedBox(height: 3.0),
            Text(
              dateStr,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelMedium?.copyWith(
                color: AppColors.textMuted,
                fontWeight: FontWeight.w500,
                fontSize: 11.5,
              ),
            ),
            Text(
              greeting,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
                fontSize: 15.5,
              ),
            ),
          ],
        ),
        actions: [
          if (isLiveOrRelease)
            IconButton(
              tooltip: 'Refresh GPS',
              icon: state.isRefreshingLocation
                  ? const SizedBox(
                      width: 18.0,
                      height: 18.0,
                      child: CircularProgressIndicator(strokeWidth: 2.0),
                    )
                  : Icon(
                      state.locationError != null
                          ? Icons.gps_off_rounded
                          : Icons.my_location_rounded,
                      color: state.isInsideGeofence && state.locationError == null
                          ? AppColors.success
                          : AppColors.error,
                    ),
              onPressed: state.isRefreshingLocation
                  ? null
                  : () => notifier.refreshLocation(),
            )
          else ...[
            // Debug Toggle: Inside vs Outside Geofence (QA/Tests only)
            IconButton(
              tooltip: state.isInsideGeofence
                  ? 'Simulate Outside Site Radius'
                  : 'Simulate Inside Site Radius',
              icon: Icon(
                state.isInsideGeofence
                    ? Icons.location_on_rounded
                    : Icons.location_off_rounded,
                color: state.isInsideGeofence ? AppColors.success : AppColors.error,
              ),
              onPressed: () => notifier.toggleGeofenceRadius(),
            ),

            // Widget Gallery
            IconButton(
              tooltip: 'Widget Gallery',
              icon: const Icon(Icons.palette_outlined),
              onPressed: () => context.push('/gallery'),
            ),
          ],

          // Avatar Initials
          Padding(
            padding: const EdgeInsets.only(right: AppSpacing.screenHorizontal),
            child: AvatarInitials(
              initials: state.employee.initials,
              size: 36.0,
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: state.isLoading
            ? const Center(child: CircularProgressIndicator())
            : RefreshIndicator(
                onRefresh: () => notifier.refreshLocation(),
                child: ListView(
                  padding: const EdgeInsets.all(AppSpacing.screenHorizontal),
                  children: [
                    // Offline / Low-Network Notice Banner
                    if (state.isOfflineMode) ...[
                      OfflineNoticeBanner(
                        pendingSyncCount: state.pendingSyncCount,
                      ),
                      const SizedBox(height: AppSpacing.sm),
                    ],

                    // Mock Location Spoofing Alert
                    if (state.isMockLocationDetected) ...[
                      const MockLocationAlert(),
                      const SizedBox(height: AppSpacing.sm),
                    ],

                    // Geofence Boundary Proximity Indicator
                    if (state.isNearBoundary && state.isInsideGeofence) ...[
                      BoundaryProximityBanner(
                        distanceMeters: state.currentDistanceMeters,
                        radiusMeters:
                            state.selectedLocation.radiusMeters.round(),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                    ],

                    // Profile Incomplete Block Banner
                    if (state.isProfileIncomplete) ...[
                      _AttendanceBlockCard(
                        icon: Icons.person_outline_rounded,
                        title: 'Profile setup required',
                        message:
                            'Complete your first-login profile details before marking attendance.',
                        actionLabel: 'Complete Profile',
                        onAction: () => context.go('/profile-setup'),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // No Assigned Sites Block Banner
                    if (!state.hasAssignedSites) ...[
                      _AttendanceBlockCard(
                        icon: Icons.domain_disabled_rounded,
                        title: 'No assigned work sites',
                        message:
                            state.locationError ??
                                'No construction sites are assigned to your account.',
                        actionLabel: 'Retry',
                        onAction: () => notifier.refreshLocation(),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // Missing Site Coordinates Block Banner
                    if (state.hasAssignedSites && state.siteMissingCoordinates) ...[
                      _AttendanceBlockCard(
                        icon: Icons.location_searching_rounded,
                        title: 'Site GPS not configured',
                        message:
                            'GPS coordinates are not set for ${state.selectedLocation.name}. Attendance is blocked until configured.',
                        actionLabel: 'Refresh',
                        onAction: () => notifier.refreshLocation(),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // GPS Permission / Location Error Banner
                    if (state.hasAssignedSites &&
                        !state.siteMissingCoordinates &&
                        state.locationError != null) ...[
                      _AttendanceBlockCard(
                        icon: Icons.gps_off_rounded,
                        title: 'GPS verification failed',
                        message: state.locationError!,
                        actionLabel: 'Retry GPS',
                        onAction: () => notifier.refreshLocation(),
                        secondaryActionLabel: state.isLocationServiceDisabled
                            ? 'Turn on GPS'
                            : (state.isLocationPermissionPermanentlyDenied ||
                                    state.isLocationPermissionDenied
                                ? 'Open App Settings'
                                : null),
                        onSecondaryAction: state.isLocationServiceDisabled
                            ? () =>
                                GeolocatorLocationService.openLocationSettings()
                            : ((state.isLocationPermissionPermanentlyDenied ||
                                    state.isLocationPermissionDenied)
                                ? () =>
                                    GeolocatorLocationService.openAppSettings()
                                : null),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // 1. Geofence Card with Map, Site Details, and Inside/Outside Chip
                    if (state.hasAssignedSites) ...[
                      GeofenceCard(
                        selectedLocation: state.selectedLocation,
                        allLocations: state.assignedLocations,
                        isInside: state.isInsideGeofence &&
                            !state.siteMissingCoordinates &&
                            state.locationError == null,
                        distanceMeters: state.currentDistanceMeters,
                        userLatitude: state.lastLatitude,
                        userLongitude: state.lastLongitude,
                        gpsAccuracyMeters: state.gpsAccuracyMeters,
                        onLocationChanged: (loc) =>
                            notifier.selectLocation(loc),
                      ),
                      if (isLiveOrRelease &&
                          state.lastLatitude != null &&
                          state.lastLongitude != null) ...[
                        const SizedBox(height: AppSpacing.xs),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 4.0),
                          child: Text(
                            'Live GPS: ${state.lastLatitude!.toStringAsFixed(6)}, ${state.lastLongitude!.toStringAsFixed(6)}'
                            '${state.gpsAccuracyMeters != null ? ' (±${state.gpsAccuracyMeters!.round()} m)' : ''}',
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: AppColors.textMuted,
                              fontSize: 11.5,
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // GPS Weak Accuracy Warning Banner (> site maxAccuracyMeters)
                    if (state.hasAssignedSites &&
                        !state.siteMissingCoordinates &&
                        state.locationError == null &&
                        !state.isMockLocationDetected &&
                        state.isAccuracyTooLow) ...[
                      _AttendanceBlockCard(
                        icon: Icons.network_check_rounded,
                        title: 'Weak GPS signal accuracy',
                        message:
                            'Current accuracy is ±${state.gpsAccuracyMeters?.round() ?? 0} m (required ≤ ${state.selectedLocation.maxAccuracyMeters.round()} m). Step outdoors for a stronger GPS lock.',
                        actionLabel: 'Retry GPS',
                        onAction: () => notifier.refreshLocation(),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // Active Approved Override Banner
                    if (notifier.activeOverrideUuid != null &&
                        state.isInsideGeofence) ...[
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.md,
                          vertical: AppSpacing.sm,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.successContainer,
                          borderRadius: AppSpacing.borderRadiusInput,
                          border: Border.all(
                            color: AppColors.success.withValues(alpha: 0.35),
                          ),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.verified_user_rounded,
                              size: 18.0,
                              color: AppColors.success,
                            ),
                            const SizedBox(width: AppSpacing.xs),
                            Expanded(
                              child: Text(
                                'Supervisor geofence override active for ${state.selectedLocation.name}.',
                                style: theme.textTheme.labelMedium?.copyWith(
                                  color: AppColors.success,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // 2. Outside-Site Alert (when outside geofence boundary)
                    if (state.hasAssignedSites &&
                        !state.siteMissingCoordinates &&
                        state.locationError == null &&
                        !state.isInsideGeofence) ...[
                      OutsideSiteAlert(
                        siteName: state.selectedLocation.name,
                        distanceMeters: state.currentDistanceMeters,
                        radiusMeters:
                            state.selectedLocation.radiusMeters.round(),
                        isRefreshing: state.isRefreshingLocation,
                        onRefreshLocation: () => notifier.refreshLocation(),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],

                    // 3. Status Hero Card (Primary navy, Punch In/Out, Live worked hours)
                    StatusHeroCard(
                      isPunchedIn: state.isPunchedIn,
                      isInsideGeofence: !state.isAttendanceBlocked,
                      isMockLocationDetected: state.isMockLocationDetected,
                      workedToday: state.workedTodayLive,
                      lastPunch: state.lastPunch,
                      onPunchPressed: onPunchPressed ??
                          () {
                            if (state.isProfileIncomplete) {
                              context.go('/profile-setup');
                              return;
                            }
                            if (state.isAttendanceBlocked) return;
                            final typeParam = state.isPunchedIn ? 'out' : 'in';
                            final router = GoRouter.maybeOf(context);
                            if (router != null) {
                              context.push('/punch/selfie?type=$typeParam');
                            } else {
                              notifier.togglePunchDirect();
                            }
                          },
                    ),
                    const SizedBox(height: AppSpacing.lg),

                    // 4. Today's Sessions Preview (last 2 sessions) + View all -> /today
                    TodaysSessionsPreview(
                      sessions: state.todaySessions,
                      onViewAll: () {
                        final router = GoRouter.maybeOf(context);
                        if (router != null) {
                          context.go('/today');
                        }
                      },
                    ),
                    const SizedBox(height: AppSpacing.md),

                    // Leaves, Holidays & Requests Shortcut
                    Card(
                      elevation: 0,
                      margin: EdgeInsets.zero,
                      shape: const RoundedRectangleBorder(
                        borderRadius: AppSpacing.borderRadiusCard,
                        side: BorderSide(color: AppColors.cardBorder),
                      ),
                      child: ListTile(
                        leading: Container(
                          width: 40,
                          height: 40,
                          decoration: const BoxDecoration(
                            color: AppColors.primaryContainer,
                            borderRadius: AppSpacing.borderRadiusInput,
                          ),
                          child: const Icon(
                            Icons.event_note_rounded,
                            color: AppColors.primary,
                            size: 20,
                          ),
                        ),
                        title: Text(
                          'Leaves, Holidays & Requests',
                          style: theme.textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        subtitle: Text(
                          'Apply leave, check balances & track approvals',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: AppColors.textMuted,
                          ),
                        ),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () {
                          final router = GoRouter.maybeOf(context);
                          if (router != null) {
                            context.push('/leaves');
                          }
                        },
                      ),
                    ),
                    const SizedBox(height: AppSpacing.lg),

                    if (!isLiveOrRelease) ...[
                      // 5. Interactive Debug Switcher Bar (QA/Tests only)
                      _DebugSwitcherBar(
                        isInside: state.isInsideGeofence,
                        distanceMeters: state.currentDistanceMeters,
                        employeeType: state.employee.employeeType,
                        isOffline: state.isOfflineMode,
                        isMockGps: state.isMockLocationDetected,
                        onToggleRadius: () => notifier.toggleGeofenceRadius(),
                        onToggleEmployeeType: () =>
                            notifier.toggleEmployeeType(),
                        onToggleOffline: () => notifier.toggleOfflineMode(),
                        onToggleMockGps: () =>
                            notifier.toggleMockLocationDetection(),
                        onSimulateNearBoundary: () =>
                            notifier.simulateNearBoundary(),
                      ),
                      const SizedBox(height: AppSpacing.md),
                    ],
                  ],
                ),
              ),
      ),
    );
  }
}

class _AttendanceBlockCard extends StatelessWidget {
  const _AttendanceBlockCard({
    required this.icon,
    required this.title,
    required this.message,
    required this.actionLabel,
    required this.onAction,
    this.secondaryActionLabel,
    this.onSecondaryAction,
  });

  final IconData icon;
  final String title;
  final String message;
  final String actionLabel;
  final VoidCallback onAction;
  final String? secondaryActionLabel;
  final VoidCallback? onSecondaryAction;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.errorContainer,
        borderRadius: AppSpacing.borderRadiusCard,
        border: Border.all(color: AppColors.error.withValues(alpha: 0.35)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: AppColors.error, size: 22.0),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: AppColors.error,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2.0),
                Text(
                  message,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: AppColors.text,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Wrap(
                  spacing: AppSpacing.md,
                  runSpacing: AppSpacing.xs,
                  children: [
                    TextButton(
                      onPressed: onAction,
                      style: TextButton.styleFrom(
                        padding: EdgeInsets.zero,
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      child: Text(
                        actionLabel,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                    if (secondaryActionLabel != null &&
                        onSecondaryAction != null)
                      TextButton(
                        onPressed: onSecondaryAction,
                        style: TextButton.styleFrom(
                          padding: EdgeInsets.zero,
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: Text(
                          secondaryActionLabel!,
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DebugSwitcherBar extends StatelessWidget {
  const _DebugSwitcherBar({
    required this.isInside,
    required this.distanceMeters,
    required this.employeeType,
    required this.isOffline,
    required this.isMockGps,
    required this.onToggleRadius,
    required this.onToggleEmployeeType,
    required this.onToggleOffline,
    required this.onToggleMockGps,
    required this.onSimulateNearBoundary,
  });

  final bool isInside;
  final int distanceMeters;
  final EmployeeType employeeType;
  final bool isOffline;
  final bool isMockGps;
  final VoidCallback onToggleRadius;
  final VoidCallback onToggleEmployeeType;
  final VoidCallback onToggleOffline;
  final VoidCallback onToggleMockGps;
  final VoidCallback onSimulateNearBoundary;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.card,
        borderRadius: AppSpacing.borderRadiusCard,
        border: Border.all(color: AppColors.cardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.bug_report_outlined,
                size: 16.0,
                color: AppColors.textMuted,
              ),
              const SizedBox(width: AppSpacing.xs),
              Text(
                'PHASE 7 QA & EDGE CASE DEBUG CONTROLS',
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: AppColors.textMuted,
                      letterSpacing: 0.5,
                      fontSize: 10.0,
                    ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.xs,
            runSpacing: AppSpacing.xs,
            children: [
              OutlinedButton.icon(
                onPressed: onToggleRadius,
                icon: Icon(
                  isInside ? Icons.near_me : Icons.near_me_disabled,
                  size: 15.0,
                  color: isInside ? AppColors.success : AppColors.error,
                ),
                label: Text(
                  isInside ? 'Outside' : 'Inside',
                  style: const TextStyle(fontSize: 11.0),
                ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppSpacing.borderRadiusChip,
                  ),
                ),
              ),
              OutlinedButton.icon(
                onPressed: onToggleEmployeeType,
                icon: Icon(
                  employeeType == EmployeeType.site
                      ? Icons.apartment
                      : Icons.business,
                  size: 15.0,
                  color: AppColors.primary,
                ),
                label: Text(
                  employeeType == EmployeeType.site ? 'To Office' : 'To Site',
                  style: const TextStyle(fontSize: 11.0),
                ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppSpacing.borderRadiusChip,
                  ),
                ),
              ),
              OutlinedButton.icon(
                onPressed: onToggleOffline,
                icon: Icon(
                  isOffline ? Icons.cloud_off : Icons.cloud_done,
                  size: 15.0,
                  color: isOffline ? AppColors.warning : AppColors.success,
                ),
                label: Text(
                  isOffline ? 'Online' : 'Offline',
                  style: const TextStyle(fontSize: 11.0),
                ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppSpacing.borderRadiusChip,
                  ),
                ),
              ),
              OutlinedButton.icon(
                onPressed: onToggleMockGps,
                icon: Icon(
                  isMockGps ? Icons.fmd_bad : Icons.gps_fixed,
                  size: 15.0,
                  color: isMockGps ? AppColors.error : AppColors.primary,
                ),
                label: Text(
                  isMockGps ? 'Clean GPS' : 'Mock GPS',
                  style: const TextStyle(fontSize: 11.0),
                ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppSpacing.borderRadiusChip,
                  ),
                ),
              ),
              OutlinedButton.icon(
                onPressed: onSimulateNearBoundary,
                icon: const Icon(
                  Icons.radar,
                  size: 15.0,
                  color: AppColors.primary,
                ),
                label: const Text(
                  'Near Boundary',
                  style: TextStyle(fontSize: 11.0),
                ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppSpacing.borderRadiusChip,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
