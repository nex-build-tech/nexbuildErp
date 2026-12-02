import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../app/theme/app_typography.dart';
import '../../../core/widgets/info_card.dart';
import '../../../core/widgets/primary_button.dart';
import '../providers/auth_provider.dart';

class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key});

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  static const int _otpLength = 6;
  final List<TextEditingController> _controllers = List.generate(
    _otpLength,
    (_) => TextEditingController(),
  );
  final List<FocusNode> _focusNodes = List.generate(
    _otpLength,
    (_) => FocusNode(),
  );

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_focusNodes.isNotEmpty) {
        _focusNodes[0].requestFocus();
      }
    });
  }

  @override
  void dispose() {
    for (final c in _controllers) {
      c.dispose();
    }
    for (final fn in _focusNodes) {
      fn.dispose();
    }
    super.dispose();
  }

  String get _currentOtp => _controllers.map((c) => c.text).join();

  void _onDigitChanged(int index, String value) {
    ref.read(authProvider.notifier).resetError();

    if (value.length > 1) {
      final digits = value.replaceAll(RegExp(r'\D'), '');
      for (int i = 0; i < _otpLength && i < digits.length; i++) {
        _controllers[i].text = digits[i];
      }
      final nextIndex =
          digits.length < _otpLength ? digits.length : _otpLength - 1;
      _focusNodes[nextIndex].requestFocus();
      if (_currentOtp.length == _otpLength) {
        _handleVerify();
      }
      return;
    }

    if (value.isNotEmpty) {
      if (index < _otpLength - 1) {
        _focusNodes[index + 1].requestFocus();
      } else {
        _focusNodes[index].unfocus();
        _handleVerify();
      }
    }
  }

  void _onKeyEvent(int index, KeyEvent event) {
    if (event is KeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.backspace &&
        _controllers[index].text.isEmpty &&
        index > 0) {
      _controllers[index - 1].clear();
      _focusNodes[index - 1].requestFocus();
    }
  }

  Future<void> _handleVerify() async {
    final otp = _currentOtp;
    final notifier = ref.read(authProvider.notifier);
    final authBefore = ref.read(authProvider);

    final success = authBefore.hasPendingErpOtp
        ? await notifier.verifyErpOtp(otp)
        : await notifier.verifyOtp(otp);

    if (!success || !mounted) return;

    final authState = ref.read(authProvider);
    if (authState.isLiveErpSession && !authState.profileCompleted) {
      context.go('/profile-setup');
    } else if (authState.hasCompletedPermissions) {
      context.go('/home');
    } else {
      context.go('/permissions');
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final authState = ref.watch(authProvider);
    final rawPhone = authState.hasPendingErpOtp
        ? (authState.pendingOtpPhone ?? '')
        : (authState.phoneNumber ?? '98765 43210');

    final displayPhone = rawPhone.length == 10 && !rawPhone.startsWith('+')
        ? '+91 ${rawPhone.substring(0, 5)} ${rawPhone.substring(5)}'
        : (rawPhone.isNotEmpty ? rawPhone : 'registered mobile');

    final secondsStr = authState.otpCountdown.toString().padLeft(2, '0');

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Back to login',
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            ref.read(authProvider.notifier).resetError();
            context.go('/login');
          },
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.screenHorizontal,
            vertical: AppSpacing.sm,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 56.0,
                height: 56.0,
                decoration: const BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: AppSpacing.borderRadiusHeroCard,
                ),
                child: const Icon(
                  Icons.location_on_rounded,
                  size: 30.0,
                  color: AppColors.secondary,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),

              Text(
                'TrueShift Verification',
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                  color: AppColors.text,
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                authState.pendingOtpMessage ??
                    'Enter the 6-digit verification code sent to your registered mobile or authenticator.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
              const SizedBox(height: AppSpacing.xl),

              Row(
                children: [
                  Flexible(
                    child: Text(
                      authState.hasPendingErpOtp
                          ? 'Account: ${authState.pendingOtpUsername ?? ''} ($displayPhone)'
                          : 'Mobile: $displayPhone',
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.tabular(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  InkWell(
                    onTap: () => context.go('/login'),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.xs,
                        vertical: 2.0,
                      ),
                      child: Text(
                        'Change',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: theme.colorScheme.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),

              Text(
                'Enter 6-digit verification code',
                style: theme.textTheme.labelMedium?.copyWith(
                  color: AppColors.text,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: AppSpacing.sm),

              LayoutBuilder(
                builder: (context, constraints) {
                  const totalSpacing = AppSpacing.sm * (_otpLength - 1);
                  final boxWidth =
                      ((constraints.maxWidth - totalSpacing) / _otpLength)
                          .clamp(40.0, 52.0);

                  return Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: List.generate(_otpLength, (index) {
                      return SizedBox(
                        width: boxWidth,
                        height: 54.0,
                        child: KeyboardListener(
                          focusNode: FocusNode(),
                          onKeyEvent: (event) => _onKeyEvent(index, event),
                          child: TextField(
                            controller: _controllers[index],
                            focusNode: _focusNodes[index],
                            keyboardType: TextInputType.number,
                            textAlign: TextAlign.center,
                            maxLength: 6,
                            inputFormatters: [
                              FilteringTextInputFormatter.digitsOnly,
                            ],
                            style: AppTypography.tabular(
                              fontSize: 20.0,
                              fontWeight: FontWeight.w700,
                              color: AppColors.text,
                            ),
                            decoration: InputDecoration(
                              counterText: '',
                              filled: true,
                              fillColor: AppColors.card,
                              contentPadding: EdgeInsets.zero,
                              enabledBorder: OutlineInputBorder(
                                borderRadius: AppSpacing.borderRadiusInput,
                                borderSide: BorderSide(
                                  color: authState.errorMessage != null
                                      ? AppColors.error
                                      : AppColors.cardBorder,
                                  width: 1.2,
                                ),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: AppSpacing.borderRadiusInput,
                                borderSide: const BorderSide(
                                  color: AppColors.primary,
                                  width: 2.0,
                                ),
                              ),
                            ),
                            onChanged: (v) => _onDigitChanged(index, v),
                          ),
                        ),
                      );
                    }),
                  );
                },
              ),

              const SizedBox(height: AppSpacing.md),

              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (authState.otpCountdown > 0)
                    Text(
                      'Resend code in 00:$secondsStr',
                      style: AppTypography.tabular(
                        fontSize: 13.0,
                        color: AppColors.textMuted,
                        fontWeight: FontWeight.w500,
                      ),
                    )
                  else
                    TextButton(
                      onPressed: () => authState.hasPendingErpOtp
                          ? ref.read(authProvider.notifier).resendErpOtp()
                          : ref.read(authProvider.notifier).resendOtp(),
                      child: const Text('Resend OTP'),
                    ),
                ],
              ),

              if (authState.errorMessage != null) ...[
                const SizedBox(height: AppSpacing.md),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.md,
                    vertical: AppSpacing.sm,
                  ),
                  decoration: const BoxDecoration(
                    color: AppColors.errorContainer,
                    borderRadius: AppSpacing.borderRadiusInput,
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.error_outline_rounded,
                        size: 18.0,
                        color: AppColors.error,
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Text(
                          authState.errorMessage!,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: AppColors.onErrorContainer,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: AppSpacing.xl),

              PrimaryButton(
                text: 'Verify & Sign In',
                isLoading: authState.isLoading,
                onPressed: _handleVerify,
              ),

              const SizedBox(height: AppSpacing.xxl),

              InfoCard(
                backgroundColor: AppColors.surface,
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.verified_user_outlined,
                      size: 24.0,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Text(
                        'Your account and device session are protected with encrypted tokens and site geofence checks.',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: AppColors.textMuted,
                          fontSize: 13.0,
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
    );
  }
}
