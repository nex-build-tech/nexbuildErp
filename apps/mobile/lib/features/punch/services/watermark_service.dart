import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

class WatermarkPayload {
  const WatermarkPayload({
    required this.siteName,
    this.siteCode,
    required this.latitude,
    required this.longitude,
    this.distanceMeters,
    this.staffName,
    this.capturedAt,
  });

  final String siteName;
  final String? siteCode;
  final double latitude;
  final double longitude;
  final double? distanceMeters;
  final String? staffName;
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
  /// Stamps GPS coordinates, site details, timestamp, and the Kings Builders
  /// crown emblem onto the captured camera image bytes.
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

    final width = math.max(480.0, (srcWidth * scale).roundToDouble());
    final height = math.max(360.0, (srcHeight * scale).roundToDouble());

    final recorder = ui.PictureRecorder();
    final canvas = Canvas(
      recorder,
      Rect.fromLTWH(0, 0, width, height),
    );

    // 1. Draw captured photo
    canvas.drawImageRect(
      sourceImage,
      Rect.fromLTWH(0, 0, srcWidth, srcHeight),
      Rect.fromLTWH(0, 0, width, height),
      Paint()..filterQuality = FilterQuality.high,
    );

    // 2. Draw bottom translucent watermark strip
    final barHeight = math.max(112.0, height * 0.21);
    final barTop = height - barHeight;
    canvas.drawRect(
      Rect.fromLTWH(0, barTop, width, barHeight),
      Paint()..color = const Color(0xCC0F172A),
    );

    // Gold top border (#C5A04E)
    canvas.drawRect(
      Rect.fromLTWH(0, barTop, width, 4.0),
      Paint()..color = const Color(0xFFC5A04E),
    );

    // 3. Draw Kings Crown emblem (mirrors apps/web/src/assets/kingsLogo.svg)
    final padding = math.max(16.0, width * 0.025);
    final logoSize = math.min(64.0, barHeight - 28.0);
    final logoTop = barTop + (barHeight - logoSize) / 2.0;
    _drawKingsCrownLogo(
      canvas,
      Offset(padding, logoTop),
      logoSize,
    );

    // 4. Draw Site, GPS, Staff, and Date/Time text
    final textStartX = padding + logoSize + 16.0;
    final textMaxWidth = math.max(120.0, width - textStartX - padding);

    final now = payload.capturedAt ?? DateTime.now();
    final timestampLabel = DateFormat('dd MMM yyyy, hh:mm:ss a').format(now);
    final siteLabel = (payload.siteCode != null && payload.siteCode!.isNotEmpty)
        ? '${payload.siteName} (${payload.siteCode})'
        : payload.siteName;

    final titleSize = math.max(15.0, width * 0.021);
    final metaSize = math.max(13.0, width * 0.017);

    var currentY = barTop + 14.0;

    currentY += _paintTextLine(
      canvas,
      'KINGS BUILDERS  •  $siteLabel',
      Offset(textStartX, currentY),
      textMaxWidth,
      TextStyle(
        color: const Color(0xFFFBBF24),
        fontSize: titleSize,
        fontWeight: FontWeight.w800,
      ),
    );

    currentY += 4.0;
    final distText = payload.distanceMeters != null
        ? '  •  Dist: ${payload.distanceMeters!.round()}m'
        : '';
    currentY += _paintTextLine(
      canvas,
      'GPS: ${payload.latitude.toStringAsFixed(6)}, ${payload.longitude.toStringAsFixed(6)}$distText',
      Offset(textStartX, currentY),
      textMaxWidth,
      TextStyle(
        color: const Color(0xFFF8FAFC),
        fontSize: metaSize,
        fontWeight: FontWeight.w600,
      ),
    );

    currentY += 4.0;
    final staffPrefix =
        (payload.staffName != null && payload.staffName!.trim().isNotEmpty)
            ? '${payload.staffName!.trim()}  •  '
            : '';
    _paintTextLine(
      canvas,
      '$staffPrefix$timestampLabel',
      Offset(textStartX, currentY),
      textMaxWidth,
      TextStyle(
        color: const Color(0xFFCBD5E1),
        fontSize: metaSize,
        fontWeight: FontWeight.w500,
      ),
    );

    final picture = recorder.endRecording();
    final finalImage = await picture.toImage(width.round(), height.round());
    final byteData =
        await finalImage.toByteData(format: ui.ImageByteFormat.png);

    sourceImage.dispose();
    finalImage.dispose();

    if (byteData == null) {
      throw StateError('Failed to encode watermarked attendance image.');
    }

    final pngBytes = byteData.buffer.asUint8List();
    final dataUrl = 'data:image/png;base64,${base64Encode(pngBytes)}';

    return WatermarkedPhotoResult(
      pngBytes: pngBytes,
      dataUrl: dataUrl,
      timestampLabel: timestampLabel,
    );
  }

  static double _paintTextLine(
    Canvas canvas,
    String text,
    Offset offset,
    double maxWidth,
    TextStyle style,
  ) {
    final tp = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: ui.TextDirection.ltr,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: maxWidth);
    tp.paint(canvas, offset);
    return tp.height;
  }

  static void _drawKingsCrownLogo(Canvas canvas, Offset origin, double size) {
    canvas.save();
    canvas.translate(origin.dx, origin.dy);
    final s = size / 32.0;
    canvas.scale(s, s);

    // Outer crown silhouette (from kingsLogo.svg viewBox 0..32)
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

    // Inner facet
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

    // Plinth foundation beam
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(7, 24, 18, 3.5),
        const Radius.circular(1),
      ),
      Paint()..color = const Color(0xFF78350F),
    );

    // Crown keystone jewels
    final jewelFill = Paint()..color = const Color(0xFFFEF3C7);
    canvas.drawCircle(const Offset(16, 4.5), 1.5, jewelFill);
    canvas.drawCircle(const Offset(3.5, 7.5), 1.2, jewelFill);
    canvas.drawCircle(const Offset(28.5, 7.5), 1.2, jewelFill);

    canvas.restore();
  }
}
