import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/services/push_notification_service.dart';
import '../providers/auth_provider.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _boot();
      }
    });
  }

  Future<void> _boot() async {
    unawaited(PushNotificationService.instance.initialize().catchError((_) {}));
    final results = await Future.wait<dynamic>([
      ref
          .read(authProvider.notifier)
          .restoreSession()
          .timeout(const Duration(seconds: 3), onTimeout: () => false)
          .catchError((_) => false),
      Future<void>.delayed(const Duration(milliseconds: 900)),
    ]);

    if (!mounted) return;
    final restored = results[0] == true;

    if (restored) {
      final auth = ref.read(authProvider);
      if (auth.isLiveErpSession && !auth.profileCompleted) {
        context.go('/profile-setup');
      } else if (!auth.hasCompletedPermissions) {
        context.go('/permissions');
      } else {
        context.go('/home');
      }
    } else {
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      backgroundColor: AppColors.primary,
      body: SafeArea(
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 72.0,
                height: 72.0,
                decoration: const BoxDecoration(
                  color: AppColors.secondary,
                  borderRadius: AppSpacing.borderRadiusHeroCard,
                ),
                child: const Icon(
                  Icons.location_on_rounded,
                  size: 40.0,
                  color: AppColors.onSecondary,
                ),
              ),
              const SizedBox(height: AppSpacing.xl),
              Text(
                'TrueShift',
                style: theme.textTheme.displaySmall?.copyWith(
                  color: AppColors.onPrimary,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Real hours. Real shifts.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.primaryContainer,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
