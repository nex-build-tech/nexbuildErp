import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../app/theme/app_typography.dart';
import '../../../core/widgets/info_card.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/widgets/trueshift_logo.dart';
import '../providers/auth_provider.dart';

class _DemoErpAccount {
  const _DemoErpAccount({
    required this.label,
    required this.username,
    required this.password,
  });

  final String label;
  final String username;
  final String password;
}

const List<_DemoErpAccount> _demoErpAccounts = [
  _DemoErpAccount(label: 'Site Mgr', username: 'sitemgr', password: 'site123'),
  _DemoErpAccount(label: 'Admin', username: 'admin', password: 'admin123'),
  _DemoErpAccount(label: 'Boss', username: 'boss', password: 'boss123'),
  _DemoErpAccount(label: 'Store', username: 'store', password: 'store123'),
];

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  static const bool _showDemoLogins = bool.fromEnvironment(
    'SHOW_DEMO_LOGINS',
    defaultValue: true,
  );
  final TextEditingController _phoneController = TextEditingController();
  final FocusNode _phoneFocusNode = FocusNode();

  final TextEditingController _usernameController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _tenantController =
      TextEditingController(text: 'kings');
  final TextEditingController _serverUrlController = TextEditingController();

  bool _useErpAccount = kReleaseMode;
  bool _obscurePassword = true;
  bool _showServerConfig = false;

  @override
  void initState() {
    super.initState();
    _serverUrlController.text = ref.read(authProvider).apiBaseUrl;
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _phoneFocusNode.dispose();
    _usernameController.dispose();
    _passwordController.dispose();
    _tenantController.dispose();
    _serverUrlController.dispose();
    super.dispose();
  }

  Future<void> _handleSendOtp() async {
    final authNotifier = ref.read(authProvider.notifier);
    final success = await authNotifier.sendOtp(_phoneController.text);
    if (success && mounted) {
      context.go('/otp');
    }
  }

  Future<void> _handleErpLogin() async {
    final authNotifier = ref.read(authProvider.notifier);
    final success = await authNotifier.loginWithErp(
      username: _usernameController.text,
      password: _passwordController.text,
      tenantSlug: _tenantController.text,
      serverUrl: _serverUrlController.text,
    );
    if (!success || !mounted) return;

    final authState = ref.read(authProvider);
    if (authState.hasPendingErpOtp) {
      context.go('/otp');
      return;
    }
    if (!authState.profileCompleted) {
      context.go('/profile-setup');
    } else if (authState.hasCompletedPermissions) {
      context.go('/home');
    } else {
      context.go('/permissions');
    }
  }

  Future<void> _applyAndSubmitDemoAccount(_DemoErpAccount account) async {
    ref.read(authProvider.notifier).resetError();
    _usernameController.text = account.username;
    _passwordController.text = account.password;
    if (_tenantController.text.trim().isEmpty) {
      _tenantController.text = 'kings';
    }
    setState(() {});
    await _handleErpLogin();
  }

  void _fillDemoOtpPhone() {
    ref.read(authProvider.notifier).resetError();
    _phoneController.text = '9876543210';
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final authState = ref.watch(authProvider);

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.screenHorizontal,
            vertical: AppSpacing.lg,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: AppSpacing.xl),
              // Official TrueShift App Mark + Wordmark
              const TrueShiftLogo(
                size: 62.0,
                variant: TrueShiftLogoVariant.tile,
              ),
              const SizedBox(height: AppSpacing.lg),
              const TrueShiftLogo(
                size: 26.0,
                variant: TrueShiftLogoVariant.wordmarkPrimary,
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Selfie + site-location attendance for site and office teams.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
              const SizedBox(height: AppSpacing.lg),

              if (!kReleaseMode) ...[
                // Login Mode Switcher: Mobile OTP (demo/tests only) vs ERP Account (Live API)
                Container(
                  padding: const EdgeInsets.all(4.0),
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: AppSpacing.borderRadiusInput,
                    border: Border.all(color: AppColors.cardBorder),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: _ModeTabButton(
                          label: 'Mobile OTP',
                          selected: !_useErpAccount,
                          onTap: () {
                            ref.read(authProvider.notifier).resetError();
                            setState(() => _useErpAccount = false);
                          },
                        ),
                      ),
                      Expanded(
                        child: _ModeTabButton(
                          label: 'ERP Account',
                          selected: _useErpAccount,
                          onTap: () {
                            ref.read(authProvider.notifier).resetError();
                            setState(() => _useErpAccount = true);
                          },
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.xl),
              ] else
                const SizedBox(height: AppSpacing.md),

              if (!_useErpAccount) ...[
                // Mobile number input label
                Text(
                  'Mobile number',
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: AppColors.text,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),

                // +91 Container Input
                Container(
                  height: 56.0,
                  decoration: BoxDecoration(
                    color: AppColors.card,
                    borderRadius: AppSpacing.borderRadiusInput,
                    border: Border.all(
                      color: authState.errorMessage != null
                          ? AppColors.error
                          : AppColors.cardBorder,
                      width: 1.2,
                    ),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding:
                            const EdgeInsets.symmetric(horizontal: AppSpacing.md),
                        alignment: Alignment.center,
                        child: Text(
                          '+91',
                          style: AppTypography.tabular(
                            fontSize: 16.0,
                            fontWeight: FontWeight.w700,
                            color: AppColors.text,
                          ),
                        ),
                      ),
                      const VerticalDivider(
                        width: 1.0,
                        thickness: 1.0,
                        color: AppColors.divider,
                      ),
                      Expanded(
                        child: TextField(
                          controller: _phoneController,
                          focusNode: _phoneFocusNode,
                          keyboardType: TextInputType.phone,
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                            LengthLimitingTextInputFormatter(10),
                          ],
                          style: AppTypography.tabular(
                            fontSize: 16.0,
                            fontWeight: FontWeight.w600,
                            color: AppColors.text,
                          ),
                          decoration: InputDecoration(
                            hintText: '98765 43210',
                            hintStyle: theme.textTheme.bodyMedium?.copyWith(
                              color: AppColors.textHint,
                            ),
                            border: InputBorder.none,
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: AppSpacing.md,
                            ),
                          ),
                          onChanged: (_) {
                            if (authState.errorMessage != null) {
                              ref.read(authProvider.notifier).resetError();
                            }
                          },
                          onSubmitted: (_) => _handleSendOtp(),
                        ),
                      ),
                    ],
                  ),
                ),
              ] else ...[
                TextField(
                  controller: _usernameController,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Username',
                    hintText: 'e.g. sitemgr',
                    prefixIcon: Icon(Icons.person_outline_rounded),
                    border: OutlineInputBorder(
                      borderRadius: AppSpacing.borderRadiusInput,
                    ),
                  ),
                  onChanged: (_) => ref.read(authProvider.notifier).resetError(),
                ),
                const SizedBox(height: AppSpacing.md),
                TextField(
                  controller: _passwordController,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _handleErpLogin(),
                  decoration: InputDecoration(
                    labelText: 'Password',
                    prefixIcon: const Icon(Icons.lock_outline_rounded),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscurePassword
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                      ),
                      onPressed: () =>
                          setState(() => _obscurePassword = !_obscurePassword),
                    ),
                    border: const OutlineInputBorder(
                      borderRadius: AppSpacing.borderRadiusInput,
                    ),
                  ),
                  onChanged: (_) => ref.read(authProvider.notifier).resetError(),
                ),
                const SizedBox(height: AppSpacing.sm),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Tenant: ${_tenantController.text}',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                    TextButton(
                      onPressed: () =>
                          setState(() => _showServerConfig = !_showServerConfig),
                      child: Text(
                        _showServerConfig ? 'Hide Server' : 'Server Settings',
                      ),
                    ),
                  ],
                ),
                if (_showServerConfig) ...[
                  const SizedBox(height: AppSpacing.xs),
                  TextField(
                    controller: _tenantController,
                    decoration: const InputDecoration(
                      labelText: 'Tenant Slug',
                      border: OutlineInputBorder(
                        borderRadius: AppSpacing.borderRadiusInput,
                      ),
                    ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  TextField(
                    controller: _serverUrlController,
                    decoration: const InputDecoration(
                      labelText: 'API Base URL',
                      hintText: 'https://your-server.com/api/v1',
                      border: OutlineInputBorder(
                        borderRadius: AppSpacing.borderRadiusInput,
                      ),
                    ),
                  ),
                ],
              ],

              // Error banner if any
              if (authState.errorMessage != null) ...[
                const SizedBox(height: AppSpacing.sm),
                Row(
                  children: [
                    const Icon(
                      Icons.error_outline_rounded,
                      size: 16.0,
                      color: AppColors.error,
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    Expanded(
                      child: Text(
                        authState.errorMessage!,
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.error,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ],

              const SizedBox(height: AppSpacing.xl),

              // Primary Action Button
              PrimaryButton(
                text: _useErpAccount ? 'Sign In to TrueShift' : 'Send OTP',
                isLoading: authState.isLoading,
                onPressed: _useErpAccount ? _handleErpLogin : _handleSendOtp,
              ),

              if (_showDemoLogins) ...[
                const SizedBox(height: AppSpacing.md),
                if (_useErpAccount)
                  InfoCard(
                    backgroundColor: AppColors.surface,
                    padding: const EdgeInsets.all(AppSpacing.md),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(
                              Icons.bolt_rounded,
                              size: 16.0,
                              color: AppColors.primary,
                            ),
                            const SizedBox(width: AppSpacing.xs),
                            Text(
                              'Demo Logins (Tap to Sign In)',
                              style: theme.textTheme.labelMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: AppColors.text,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: AppSpacing.sm),
                        Wrap(
                          spacing: AppSpacing.xs,
                          runSpacing: AppSpacing.xs,
                          children: _demoErpAccounts
                              .map(
                                (acc) => ActionChip(
                                  avatar: const Icon(
                                    Icons.person_outline_rounded,
                                    size: 15.0,
                                  ),
                                  label: Text(
                                    '${acc.label}: ${acc.username}',
                                    style: const TextStyle(
                                      fontSize: 12.0,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  onPressed: authState.isLoading
                                      ? null
                                      : () => _applyAndSubmitDemoAccount(acc),
                                ),
                              )
                              .toList(),
                        ),
                      ],
                    ),
                  )
                else
                  Align(
                    alignment: Alignment.centerLeft,
                    child: ActionChip(
                      avatar: const Icon(
                        Icons.bolt_rounded,
                        size: 16.0,
                        color: AppColors.primary,
                      ),
                      label: const Text(
                        'Use Demo Mobile (+91 98765 43210 • OTP 123456)',
                        style: TextStyle(
                          fontSize: 12.0,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      onPressed: authState.isLoading ? null : _fillDemoOtpPhone,
                    ),
                  ),
              ],

              const SizedBox(height: AppSpacing.xxl),

              // Phone registration info card
              InfoCard(
                backgroundColor: AppColors.surface,
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.phone_android_rounded,
                      size: 24.0,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Text(
                        'This phone will be registered to your account. To switch phones later, ask your admin.',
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

class _ModeTabButton extends StatelessWidget {
  const _ModeTabButton({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(vertical: 10.0),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : Colors.transparent,
          borderRadius: AppSpacing.borderRadiusChip,
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13.0,
            fontWeight: FontWeight.w700,
            color: selected ? AppColors.onPrimary : AppColors.textMuted,
          ),
        ),
      ),
    );
  }
}
