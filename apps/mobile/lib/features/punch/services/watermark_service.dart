import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:intl/intl.dart';

class WatermarkPayload {
  const WatermarkPayload({
    required this.siteName,
    this.siteCode,
    required this.latitude,
    required this.longitude,
    this.distanceMeters,
    this.accuracyMeters,
    this.staffName,
    this.tenantName,
    this.capturedAt,
  });

  final String siteName;
  final String? siteCode;
  final double latitude;
  final double longitude;
  final double? distanceMeters;
  final double? accuracyMeters;
  final String? staffName;
  final String? tenantName;
  final DateTime? capturedAt;
}

class WatermarkedPhotoResult {
  const WatermarkedPhotoResult({
    required this.pngBytes,
    required this.dataUrl,
    required this.timestampLabel,
  });

  final Uint8List pngBytes;
  final String dataUrl;
  final String timestampLabel;
}

abstract final class WatermarkService {
  /// Stamps GPS coordinates, accuracy, site details, timestamp, and tenant branding
  /// onto the captured camera image bytes, then compresses cleanly to JPEG (~100 KB).
  static Future<WatermarkedPhotoResult> applyWatermark(
    Uint8List sourceBytes,
    WatermarkPayload payload,
  ) async {
    final codec = await ui.instantiateImageCodec(sourceBytes);
    final frame = await codec.getNextFrame();
    final sourceImage = frame.image;

    const maxWidth = 900.0;
    const maxHeight = 1200.0;
    final srcWidth = sourceImage.width.toDouble();
    final srcHeight = sourceImage.height.toDouble();
    final scaleW = srcWidth > maxWidth ? maxWidth / srcWidth : 1.0;
    final scaleH = srcHeight > maxHeight ? maxHeight / srcHeight : 1.0;
    final scale = math.min(scaleW, scaleH);

    final outWidth = math.max(480, (srcWidth * scale).round());
    final outHeight = math.max(360, (srcHeight * scale).round());

    final recorder = ui.PictureRecorder();
    final canvas = ui.Canvas(
      recorder,
      ui.Rect.fromLTWH(0, 0, outWidth.toDouble(), outHeight.toDouble()),
    );

    canvas.drawImageRect(
      sourceImage,
      ui.Rect.fromLTWH(0, 0, srcWidth, srcHeight),
      ui.Rect.fromLTWH(0, 0, outWidth.toDouble(), outHeight.toDouble()),
      Paint()..filterQuality = FilterQuality.medium,
    );

    final barHeight = math.max(102.0, outHeight * 0.16);
    final barTop = outHeight - barHeight;

    canvas.drawRect(
      ui.Rect.fromLTWH(0, barTop, outWidth.toDouble(), barHeight),
      Paint()..color = const Color(0xCC0F172A),
    );

    canvas.drawRect(
      ui.Rect.fromLTWH(0, barTop, outWidth.toDouble(), 3.0),
      Paint()..color = const Color(0xFFC5A04E),
    );

    final badgeSize = math.min(barHeight - 24.0, 56.0);
    const badgeX = 16.0;
    final badgeY = barTop + (barHeight - badgeSize) / 2;

    canvas.drawRRect(
      RRect.fromRectAndRadius(
        ui.Rect.fromLTWH(badgeX, badgeY, badgeSize, badgeSize),
        const Radius.circular(10.0),
      ),
      Paint()..color = const Color(0xFF1E293B),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        ui.Rect.fromLTWH(badgeX, badgeY, badgeSize, badgeSize),
        const Radius.circular(10.0),
      ),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = const Color(0xFFC5A04E),
    );

    _drawCrownMark(
      canvas,
      ui.Rect.fromLTWH(
        badgeX + 8.0,
        badgeY + 8.0,
        badgeSize - 16.0,
        badgeSize - 16.0,
      ),
    );

    final textX = badgeX + badgeSize + 14.0;
    final textMaxWidth = outWidth - textX - 14.0;
    final capturedAt = payload.capturedAt ?? DateTime.now();
    final timestampLabel =
        DateFormat('dd MMM yyyy, hh:mm:ss a').format(capturedAt);

    final brandPrefix = (payload.tenantName != null &&
            payload.tenantName!.trim().isNotEmpty)
        ? payload.tenantName!.trim().toUpperCase()
        : 'NEXBUILD ERP';

    final siteLabel = payload.siteCode != null && payload.siteCode!.isNotEmpty
        ? '${payload.siteName} (${payload.siteCode})'
        : payload.siteName;

    _paintLine(
      canvas,
      text: '$brandPrefix  •  $siteLabel',
      offset: Offset(textX, barTop + 14.0),
      maxWidth: textMaxWidth,
      style: TextStyle(
        color: const Color(0xFFFBBF24),
        fontSize: math.max(13.0, outWidth * 0.022),
        fontWeight: FontWeight.w800,
      ),
    );

    final distPart = payload.distanceMeters != null
        ? ' • Dist: ${payload.distanceMeters!.round()}m'
        : '';
    final accPart = payload.accuracyMeters != null
        ? ' • ±${payload.accuracyMeters!.round()}m'
        : '';

    _paintLine(
      canvas,
      text:
          'GPS: ${payload.latitude.toStringAsFixed(6)}, ${payload.longitude.toStringAsFixed(6)}$distPart$accPart',
      offset: Offset(textX, barTop + barHeight * 0.42),
      maxWidth: textMaxWidth,
      style: TextStyle(
        color: Colors.white,
        fontSize: math.max(11.0, outWidth * 0.0175),
        fontWeight: FontWeight.w600,
      ),
    );

    final staffPrefix = payload.staffName != null && payload.staffName!.isNotEmpty
        ? '${payload.staffName}  •  '
        : '';

    _paintLine(
      canvas,
      text: '$staffPrefix$timestampLabel',
      offset: Offset(textX, barTop + barHeight * 0.68),
      maxWidth: textMaxWidth,
      style: TextStyle(
        color: const Color(0xFFCBD5E1),
        fontSize: math.max(10.5, outWidth * 0.0165),
        fontWeight: FontWeight.w500,
      ),
    );

    final picture = recorder.endRecording();
    final renderedImage = await picture.toImage(outWidth, outHeight);
    final byteData =
        await renderedImage.toByteData(format: ui.ImageByteFormat.png);
    sourceImage.dispose();
    renderedImage.dispose();

    final rawPngBytes = byteData!.buffer.asUint8List();

    // Compress to ~90–180 KB JPEG on device before network upload to Cloudinary
    Uint8List finalBytes = rawPngBytes;
    var mimeType = 'image/png';
    try {
      final compressed = await FlutterImageCompress.compressWithList(
        rawPngBytes,
        minWidth: outWidth,
        minHeight: outHeight,
        quality: 82,
        format: CompressFormat.jpeg,
      );
      if (compressed.isNotEmpty && compressed.length >= 32) {
        finalBytes = compressed;
        mimeType = 'image/jpeg';
      }
    } on MissingPluginException {
      // Headless `flutter test` keeps rawPngBytes
    } catch (_) {
      // Keep rawPngBytes on fallback
    }

    final dataUrl = 'data:$mimeType;base64,${base64Encode(finalBytes)}';

    return WatermarkedPhotoResult(
      pngBytes: finalBytes,
      dataUrl: dataUrl,
      timestampLabel: timestampLabel,
    );
  }

  static void _paintLine(
    Canvas canvas, {
    required String text,
    required Offset offset,
    required double maxWidth,
    required TextStyle style,
  }) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: ui.TextDirection.ltr,
      maxLines: 1,
      ellipsis: '...',
    )..layout(maxWidth: maxWidth);
    painter.paint(canvas, offset);
  }

  static void _drawCrownMark(Canvas canvas, Rect rect) {
    canvas.save();
    canvas.translate(rect.left, rect.top);
    canvas.scale(rect.width / 32.0, rect.height / 32.0);

    final outerPath = Path()
      ..moveTo(16, 4.5)
      ..lineTo(21.5, 12.5)
      ..lineTo(28.5, 7.5)
      ..lineTo(25.5, 22.5)
      ..quadraticBezierTo(25.5, 24, 24, 24)
      ..lineTo(8, 24)
      ..quadraticBezierTo(6.5, 24, 6.5, 22.5)
      ..lineTo(3.5, 7.5)
      ..lineTo(10.5, 12.5)
      ..close();

    final outerPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFFF59E0B), Color(0xFFD97706), Color(0xFF92400E)],
      ).createShader(const Rect.fromLTWH(4, 4, 24, 24));
    canvas.drawPath(outerPath, outerPaint);

    canvas.drawPath(
      outerPath,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.75
        ..color = const Color(0xFFB45309),
    );

    final innerPath = Path()
      ..moveTo(16, 7.5)
      ..lineTo(19.5, 13)
      ..lineTo(24, 9.5)
      ..lineTo(22, 21)
      ..lineTo(10, 21)
      ..lineTo(8, 9.5)
      ..lineTo(12.5, 13)
      ..close();

    canvas.drawPath(
      innerPath,
      Paint()..color = const Color(0xD9FBBF24),
    );

    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(7, 24, 18, 3.5),
        const Radius.circular(1),
      ),
      Paint()..color = const Color(0xFF78350F),
    );

    final jewelFill = Paint()..color = const Color(0xFFFEF3C7);
    canvas.drawCircle(const Offset(16, 4.5), 1.5, jewelFill);
    canvas.drawCircle(const Offset(3.5, 7.5), 1.2, jewelFill);
    canvas.drawCircle(const Offset(28.5, 7.5), 1.2, jewelFill);

    canvas.restore();
  }
}
