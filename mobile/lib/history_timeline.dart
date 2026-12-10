import 'package:flutter/services.dart' show PlatformException;
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'widgets.dart';

const _paper = Color(0xfff8f6ed);
const _rule = Color(0xffb4bbab);
const _gold = Color(0xff78572c);

class HistoryTimeline extends StatelessWidget {
  const HistoryTimeline({super.key});

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: _paper,
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 22, horizontal: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Text('Đàn tranh trong đờn ca tài tử', style: serif(34)),
          ),
          const SizedBox(height: 14),
          const Text(
            'Hai bức ảnh đầu thế kỷ XX ghi lại những ban tài tử ở Marseille và Sài Gòn. Hơn một thế kỷ sau, hồ sơ UNESCO nhắc đến đàn tranh 16 dây trong dàn nhạc tài tử Nam Bộ.',
            style: TextStyle(color: muted, height: 1.55),
          ),
          const SizedBox(height: 24),
          const _Milestone(
            year: '1906',
            title: 'Marseille',
            text: 'Ban tài tử Nguyễn Tống Triều sang Pháp dự hội chợ. Bức ảnh ghi lại một lần nhạc tài tử Nam Bộ đến với công chúng ở châu Âu.',
            source: 'https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg',
            sourceLabel: 'Ảnh gốc trên Wikimedia Commons',
            media: _ArchivePhoto(
              asset: 'assets/web/tai-tu-marseille-1906.webp',
              label: 'Ban tài tử Nguyễn Tống Triều tại hội chợ Marseille',
            ),
          ),
          const _Milestone(
            year: '1911',
            title: 'Sài Gòn',
            text: 'Các nhạc công chụp ảnh cùng dàn nhạc cụ. Trong lối hòa đờn tài tử, người chơi dựa vào giai điệu chính để thêm nhấn, rung và đối đáp với giọng ca.',
            source: 'https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg',
            sourceLabel: 'Ảnh gốc trên Wikimedia Commons',
            media: _ArchivePhoto(
              asset: 'assets/web/tai-tu-sai-gon-1911.webp',
              label: 'Các thành viên một ban tài tử Sài Gòn bên những nhạc cụ của họ',
            ),
          ),
          const _Milestone(
            year: '2013',
            title: 'UNESCO ghi danh',
            text: 'Nghệ thuật đờn ca tài tử Nam Bộ được ghi danh vào Danh sách Di sản văn hóa phi vật thể đại diện của nhân loại. Đàn tranh là một nhạc cụ của loại hình này.',
            source: 'https://ich.unesco.org/en/RL/art-of-don-ca-tai-tu-music-and-song-in-southern-viet-nam-00733',
            sourceLabel: 'Đọc hồ sơ di sản',
            media: _UnescoGraphic(),
            afterGap: true,
          ),
        ],
      ),
    ),
  );
}

class _Milestone extends StatelessWidget {
  const _Milestone({
    required this.year,
    required this.title,
    required this.text,
    required this.source,
    required this.sourceLabel,
    required this.media,
    this.afterGap = false,
  });

  final String year, title, text, source, sourceLabel;
  final Widget media;
  final bool afterGap;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned(
        left: 0,
        top: 0,
        bottom: 0,
        width: 12,
        child: CustomPaint(painter: _AxisMark(afterGap)),
      ),
      Padding(
        padding: EdgeInsets.only(left: 28, bottom: afterGap ? 0 : 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (afterGap)
              Semantics(
                label: '102 năm sau',
                child: const SizedBox(height: 12),
              ),
            Text(year, style: serif(44)),
            const SizedBox(height: 10),
            media,
            const SizedBox(height: 14),
            Semantics(header: true, child: Text(title, style: serif(25))),
            const SizedBox(height: 6),
            Text(text, style: const TextStyle(color: muted, height: 1.55)),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                style: TextButton.styleFrom(
                  foregroundColor: _gold,
                  padding: const EdgeInsets.symmetric(vertical: 8),
                ),
                onPressed: () async {
                  try {
                    if (await launchUrl(
                      Uri.parse(source),
                      mode: LaunchMode.externalApplication,
                    )) {
                      return;
                    }
                  } on PlatformException {
                    // The platform may have no browser available.
                  }
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Chưa mở được liên kết.')),
                    );
                  }
                },
                iconAlignment: IconAlignment.end,
                icon: const Icon(Icons.north_east, size: 14),
                label: Text(
                  sourceLabel,
                  style: const TextStyle(decoration: TextDecoration.underline),
                ),
              ),
            ),
          ],
        ),
      ),
    ],
  );
}

class _ArchivePhoto extends StatelessWidget {
  const _ArchivePhoto({required this.asset, required this.label});

  final String asset, label;

  @override
  Widget build(BuildContext context) => AspectRatio(
    aspectRatio: 1.65,
    child: ColoredBox(
      color: const Color(0xffdbd6bf),
      child: Image.asset(asset, fit: BoxFit.contain, semanticLabel: label),
    ),
  );
}

class _UnescoGraphic extends StatelessWidget {
  const _UnescoGraphic();

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) => ConstrainedBox(
      constraints: BoxConstraints(minHeight: constraints.maxWidth / 1.65),
      child: ColoredBox(
        color: jadeDeep,
        child: CustomPaint(
          painter: const _Strings(),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'HỒ SƠ UNESCO · 00733',
                  style: TextStyle(
                    color: Color(0xffedcf97),
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.2,
                  ),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  width: 160,
                  child: Text(
                    'Đờn ca tài tử Nam Bộ',
                    style: serif(24, color: _paper),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _AxisMark extends CustomPainter {
  const _AxisMark(this.afterGap);

  final bool afterGap;

  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()..color = _rule;
    final marker = Paint()..color = jade;
    final center = Offset(6, afterGap ? 38 : 26);
    if (afterGap) {
      canvas.drawLine(const Offset(3, 1), const Offset(9, 5), marker);
      canvas.drawLine(const Offset(3, 6), const Offset(9, 10), marker);
    }
    canvas.drawLine(Offset(6, afterGap ? 14 : 0), Offset(6, size.height), line);
    canvas.drawCircle(center, 4.5, marker);
    if (!afterGap) canvas.drawCircle(center, 2.5, Paint()..color = _paper);
  }

  @override
  bool shouldRepaint(_AxisMark oldDelegate) => afterGap != oldDelegate.afterGap;
}

class _Strings extends CustomPainter {
  const _Strings();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    canvas.scale(size.width / 360, size.height / 220);
    final gold = Paint()
      ..color = const Color(0x61e3c891)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.85;
    for (var string = 0; string < 16; string++) {
      final path = Path()
        ..moveTo(122 + 8.0 * string, 224)
        ..quadraticBezierTo(294, 147 - 4.0 * string, 367, 99 - 7.0 * string);
      canvas.drawPath(path, gold);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Strings oldDelegate) => false;
}
