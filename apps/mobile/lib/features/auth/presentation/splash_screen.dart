import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/services/push_notification_service.dart';
import '../../../core/widgets/trueshift_logo.dart';
import '../providers/auth_provider.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _logoScale;
  late final Animation<double> _logoFade;
  late final Animation<double> _textSlide;
  late final Animation<double> _progressAnim;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 950),
    );

    _logoScale = Tween<double>(begin: 0.84, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.65, curve: Curves.easeOutBack),
      ),
    );
    _logoFade = Tween<double>(begin: 0.35, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.50, curve: Curves.easeOut),
      ),
    );
    _textSlide = Tween<double>(begin: 12.0, end: 0.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.18, 0.72, curve: Curves.easeOutCubic),
      ),
    );
    _progressAnim = Tween<double>(begin: 0.15, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 1.0, curve: Curves.easeInOutCubic),
      ),
    );

    _controller.forward();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _boot();
      }
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _boot() async {
    unawaited(PushNotificationService.instance.initialize().catchError((_) {}));
    final results = await Future.wait<dynamic>([
      ref
          .read(authProvider.notifier)
          .restoreSession()
          .timeout(const Duration(seconds: 3), onTimeout: () => false)
          .catchError((_) => false),
      Future<void>.delayed(const Duration(milliseconds: 1100)),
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

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        body: Container(
          width: double.infinity,
          height: double.infinity,
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                Color(0xFF1D416F),
                AppColors.primary,
                Color(0xFF0C1E35),
              ],
              stops: [0.0, 0.48, 1.0],
            ),
          ),
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Symmetric concentric geofence radar backdrop
              Positioned.fill(
                child: CustomPaint(
                  painter: _SplashBackdropPainter(),
                ),
              ),
              Positioned.fill(
                child: SafeArea(
                  child: SizedBox(
                    width: double.infinity,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.screenHorizontal,
                        vertical: AppSpacing.xl,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          const Spacer(flex: 3),
                          Center(
                            child: AnimatedBuilder(
                              animation: _controller,
                              builder: (context, _) {
                                return Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment: CrossAxisAlignment.center,
                                  children: [
                                    Transform.scale(
                                      scale: _logoScale.value,
                                      child: Opacity(
                                        opacity: _logoFade.value,
                                        child: Stack(
                                          alignment: Alignment.center,
                                          children: [
                                            Container(
                                              width: 146.0,
                                              height: 146.0,
                                              decoration: BoxDecoration(
                                                shape: BoxShape.circle,
                                                color: Colors.white
                                                    .withValues(alpha: 0.045),
                                                border: Border.all(
                                                  color: AppColors.secondary
                                                      .withValues(alpha: 0.28),
                                                  width: 1.2,
                                                ),
                                              ),
                                            ),
                                            Container(
                                              width: 116.0,
                                              height: 116.0,
                                              decoration: BoxDecoration(
                                                shape: BoxShape.circle,
                                                color: const Color(0xFF17365D),
                                                border: Border.all(
                                                  color: Colors.white
                                                      .withValues(alpha: 0.22),
                                                  width: 1.2,
                                                ),
                                                boxShadow: [
                                                  BoxShadow(
                                                    color: AppColors.secondary
                                                        .withValues(alpha: 0.16),
                                                    blurRadius: 28.0,
                                                    spreadRadius: 2.0,
                                                  ),
                                                ],
                                              ),
                                              alignment: Alignment.center,
                                              child: const TrueShiftLogo(
                                                size: 82.0,
                                                variant: TrueShiftLogoVariant
                                                    .markWhite,
                                                showShadow: false,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: AppSpacing.xl),
                                    Transform.translate(
                                      offset: Offset(0, _textSlide.value),
                                      child: Opacity(
                                        opacity: _logoFade.value,
                                        child: Column(
                                          mainAxisSize: MainAxisSize.min,
                                          crossAxisAlignment:
                                              CrossAxisAlignment.center,
                                          children: [
                                            const TrueShiftLogo(
                                              size: 32.0,
                                              variant: TrueShiftLogoVariant
                                                  .wordmarkWhite,
                                            ),
                                            const SizedBox(
                                                height: AppSpacing.sm),
                                            Text(
                                              'Real hours. Real shifts.',
                                              textAlign: TextAlign.center,
                                              style: theme.textTheme.bodyMedium
                                                  ?.copyWith(
                                                color: AppColors
                                                    .primaryContainer
                                                    .withValues(alpha: 0.92),
                                                fontWeight: FontWeight.w500,
                                                fontSize: 15.0,
                                                letterSpacing: 0.2,
                                              ),
                                            ),
                                            const SizedBox(
                                                height: AppSpacing.md),
                                            Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 12.0,
                                                vertical: 5.5,
                                              ),
                                              decoration: BoxDecoration(
                                                color: Colors.white
                                                    .withValues(alpha: 0.08),
                                                borderRadius:
                                                    AppSpacing.borderRadiusPill,
                                                border: Border.all(
                                                  color: AppColors.secondary
                                                      .withValues(alpha: 0.40),
                                                  width: 1.0,
                                                ),
                                              ),
                                              child: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  const Icon(
                                                    Icons.verified_user_rounded,
                                                    size: 13.0,
                                                    color: AppColors.secondary,
                                                  ),
                                                  const SizedBox(width: 6.0),
                                                  Flexible(
                                                    child: Text(
                                                      'GPS & FACE-VERIFIED ATTENDANCE',
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: theme
                                                          .textTheme.labelSmall
                                                          ?.copyWith(
                                                        color:
                                                            AppColors.secondary,
                                                        fontWeight:
                                                            FontWeight.w700,
                                                        fontSize: 10.0,
                                                        letterSpacing: 0.55,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ],
                                );
                              },
                            ),
                          ),
                          const Spacer(flex: 3),
                          Center(
                            child: AnimatedBuilder(
                              animation: _progressAnim,
                              builder: (context, _) {
                                return Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment: CrossAxisAlignment.center,
                                  children: [
                                    SizedBox(
                                      width: 164.0,
                                      child: ClipRRect(
                                        borderRadius:
                                            AppSpacing.borderRadiusPill,
                                        child: LinearProgressIndicator(
                                          value: _progressAnim.value,
                                          minHeight: 3.5,
                                          backgroundColor: Colors.white
                                              .withValues(alpha: 0.14),
                                          valueColor:
                                              const AlwaysStoppedAnimation<
                                                  Color>(
                                            AppColors.secondary,
                                          ),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: AppSpacing.sm),
                                    Text(
                                      'Preparing workspace...',
                                      textAlign: TextAlign.center,
                                      style:
                                          theme.textTheme.labelSmall?.copyWith(
                                        color: AppColors.primaryContainer
                                            .withValues(alpha: 0.72),
                                        fontSize: 11.5,
                                        letterSpacing: 0.3,
                                      ),
                                    ),
                                  ],
                                );
                              },
                            ),
                          ),
                          const SizedBox(height: AppSpacing.sm),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SplashBackdropPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.5, size.height * 0.43);
    final maxR = size.longestSide * 0.52;

    final ringPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    for (final factor in [0.32, 0.52, 0.74, 1.0]) {
      ringPaint.color = Colors.white.withValues(alpha: 0.045 * (1.15 - factor));
      canvas.drawCircle(center, maxR * factor, ringPaint);
    }

    final centerGlow = Paint()
      ..shader = RadialGradient(
        colors: [
          AppColors.secondary.withValues(alpha: 0.10),
          Colors.transparent,
        ],
      ).createShader(
        Rect.fromCircle(
          center: center,
          radius: size.width * 0.55,
        ),
      );
    canvas.drawCircle(center, size.width * 0.55, centerGlow);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
