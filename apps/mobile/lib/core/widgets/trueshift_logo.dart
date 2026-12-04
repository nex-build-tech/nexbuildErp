import 'package:flutter/material.dart';
import '../../app/theme/app_colors.dart';

enum TrueShiftLogoVariant {
  /// Navy rounded-square `t.` mark tile (ideal for light surfaces & app cards).
  tile,

  /// Transparent white `t.` + amber dot mark (ideal inside dark navy badges/splash).
  markWhite,

  /// Official horizontal `trueshift.` wordmark in navy + amber dot (for light surfaces).
  wordmarkPrimary,

  /// Official horizontal `trueshift.` wordmark in white + amber dot (for dark navy surfaces).
  wordmarkWhite,
}

/// Official TrueShift brand mark & wordmark renderer sourced from `TrueShift-Logo-Pack`.
class TrueShiftLogo extends StatelessWidget {
  const TrueShiftLogo({
    super.key,
    this.size = 64.0,
    this.variant = TrueShiftLogoVariant.tile,
    this.borderRadius,
    this.showShadow = true,
  });

  /// For square marks ([tile], [markWhite]), sets width & height.
  /// For horizontal wordmarks ([wordmarkPrimary], [wordmarkWhite]), sets crisp height
  /// while preserving the official ~5.45:1 wordmark aspect ratio.
  final double size;
  final TrueShiftLogoVariant variant;
  final double? borderRadius;
  final bool showShadow;

  @override
  Widget build(BuildContext context) {
    final isWordmark = variant == TrueShiftLogoVariant.wordmarkPrimary ||
        variant == TrueShiftLogoVariant.wordmarkWhite;

    if (isWordmark) {
      final asset = variant == TrueShiftLogoVariant.wordmarkWhite
          ? 'assets/images/trueshift_wordmark_white.png'
          : 'assets/images/trueshift_wordmark_primary.png';
      return Semantics(
        label: 'TrueShift',
        image: true,
        child: Image.asset(
          asset,
          height: size,
          fit: BoxFit.contain,
          filterQuality: FilterQuality.high,
          errorBuilder: (_, _, _) => Text(
            'trueshift.',
            style: TextStyle(
              fontSize: size * 0.95,
              fontWeight: FontWeight.w800,
              color: variant == TrueShiftLogoVariant.wordmarkWhite
                  ? Colors.white
                  : AppColors.primary,
              letterSpacing: -0.5,
            ),
          ),
        ),
      );
    }

    if (variant == TrueShiftLogoVariant.markWhite) {
      return Semantics(
        label: 'TrueShift mark',
        image: true,
        child: SizedBox(
          width: size,
          height: size,
          child: Image.asset(
            'assets/images/trueshift_mark_white.png',
            width: size,
            height: size,
            fit: BoxFit.contain,
            filterQuality: FilterQuality.high,
            errorBuilder: (_, _, _) => _TextFallbackTile(
              size: size,
              radius: borderRadius ?? (size * 0.24),
              filledNavy: false,
            ),
          ),
        ),
      );
    }

    final radius = borderRadius ?? (size * 0.24);
    return Semantics(
      label: 'TrueShift icon',
      image: true,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(radius),
          boxShadow: showShadow
              ? [
                  BoxShadow(
                    color: AppColors.primary.withValues(alpha: 0.20),
                    blurRadius: size * 0.26,
                    offset: Offset(0, size * 0.09),
                  ),
                ]
              : null,
        ),
        clipBehavior: Clip.antiAlias,
        child: Image.asset(
          'assets/images/trueshift_mark_tile.png',
          width: size,
          height: size,
          fit: BoxFit.cover,
          filterQuality: FilterQuality.high,
          errorBuilder: (_, _, _) => _TextFallbackTile(
            size: size,
            radius: radius,
            filledNavy: true,
          ),
        ),
      ),
    );
  }
}

class _TextFallbackTile extends StatelessWidget {
  const _TextFallbackTile({
    required this.size,
    required this.radius,
    required this.filledNavy,
  });

  final double size;
  final double radius;
  final bool filledNavy;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: filledNavy ? AppColors.primary : Colors.transparent,
        borderRadius: BorderRadius.circular(radius),
      ),
      alignment: Alignment.center,
      child: RichText(
        text: TextSpan(
          children: [
            TextSpan(
              text: 't',
              style: TextStyle(
                fontSize: size * 0.62,
                fontWeight: FontWeight.w800,
                color: Colors.white,
              ),
            ),
            TextSpan(
              text: '.',
              style: TextStyle(
                fontSize: size * 0.62,
                fontWeight: FontWeight.w900,
                color: AppColors.secondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
