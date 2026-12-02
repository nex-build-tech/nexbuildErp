import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/auth/providers/auth_provider.dart';
import '../../app/theme/app_colors.dart';

/// Shared renderer for TruShift punch selfies supporting:
/// - In-memory data URLs (`data:image/...;base64,...`)
/// - Cloudinary HTTPS URLs (`https://...`)
/// - Secured ERP API endpoints (`/api/v1/trushift/photos/...` with JWT headers)
/// - Graceful icon placeholder for offline/mock entries or load errors
class PunchPhotoWidget extends ConsumerWidget {
  const PunchPhotoWidget({
    required this.selfiePath,
    this.fit = BoxFit.cover,
    this.fallbackIconSize = 24.0,
    super.key,
  });

  final String? selfiePath;
  final BoxFit fit;
  final double fallbackIconSize;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final path = selfiePath?.trim();
    if (path == null || path.isEmpty || path.startsWith('mock://')) {
      return _buildPlaceholder();
    }

    if (path.startsWith('data:image/')) {
      final bytes = _decodeDataUrl(path);
      if (bytes != null && bytes.isNotEmpty) {
        return Image.memory(
          bytes,
          fit: fit,
          gaplessPlayback: true,
          errorBuilder: (_, _, _) => _buildPlaceholder(),
        );
      }
      return _buildPlaceholder();
    }

    if (path.startsWith('https://') || path.startsWith('http://')) {
      return Image.network(
        path,
        fit: fit,
        loadingBuilder: (context, child, progress) {
          if (progress == null) return child;
          return const Center(
            child: SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: AppColors.secondary,
              ),
            ),
          );
        },
        errorBuilder: (_, _, _) => _buildPlaceholder(),
      );
    }

    if (path.startsWith('/')) {
      final apiClient = ref.watch(apiClientProvider);
      final rootOrigin = apiClient.baseUrl.replaceFirst(RegExp(r'/api/v1$'), '');
      final fullUrl = path.startsWith('/api/v1')
          ? '$rootOrigin$path'
          : '${apiClient.baseUrl}$path';

      final headers = <String, String>{
        'X-Tenant': apiClient.tenantSlug,
        if (apiClient.hasAccessToken)
          'Authorization': 'Bearer ${apiClient.accessToken}',
      };

      return Image.network(
        fullUrl,
        fit: fit,
        headers: headers,
        loadingBuilder: (context, child, progress) {
          if (progress == null) return child;
          return const Center(
            child: SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: AppColors.secondary,
              ),
            ),
          );
        },
        errorBuilder: (_, _, _) => _buildPlaceholder(),
      );
    }

    return _buildPlaceholder();
  }

  Uint8List? _decodeDataUrl(String url) {
    final commaIdx = url.indexOf(',');
    if (commaIdx <= 0 || commaIdx + 1 >= url.length) return null;
    try {
      return base64Decode(url.substring(commaIdx + 1));
    } catch (_) {
      return null;
    }
  }

  Widget _buildPlaceholder() {
    return Container(
      color: const Color(0xFF101928),
      child: Center(
        child: Icon(
          Icons.face_rounded,
          size: fallbackIconSize,
          color: Colors.white70,
        ),
      ),
    );
  }
}
