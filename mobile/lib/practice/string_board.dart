import 'package:material_ui/material_ui.dart';

import '../catalog.dart';
import '../widgets.dart';
import 'scoring.dart';

const _lookAhead = 3.0;
const _padWidth = 76.0;
const _right = Color(0xff7fe0c0);
const _wrong = Color(0xffff9d6b);

/// Mặt đàn toàn màn hình: mỗi dây một hàng, nốt chạy từ phải về phím bên trái.
class StringBoard extends StatelessWidget {
  const StringBoard({
    super.key,
    required this.exercise,
    required this.instrument,
    required this.elapsed,
    required this.title,
    this.score,
  });

  final Exercise exercise;
  final Instrument instrument;
  final double elapsed;
  final String title;
  final Score? score;

  @override
  Widget build(BuildContext context) {
    final feedback = score?.feedback;
    final correct = feedback?.values
        .where((f) => f.rhythm == Rhythm.on && f.pitch == Pitch.right)
        .length;
    // Bản tập nằm dưới đã đọc được tên nốt, mặt đàn chỉ là hình minh họa.
    return ExcludeSemantics(
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [jade, jadeDeep],
          ),
        ),
        child: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: _BoardPainter(exercise, instrument, elapsed, feedback),
              ),
            ),
            Positioned(
              top: 8,
              right: 14,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(title, style: serif(18, color: cream)),
                  if (correct != null)
                    Text(
                      'Đúng $correct/${exercise.targets.length} nốt',
                      style: const TextStyle(color: gold, fontSize: 13),
                    ),
                ],
              ),
            ),
            if (elapsed < 0)
              Center(
                child: Text(
                  '${(-elapsed / exercise.beatSeconds).ceil().clamp(1, exercise.beatsPerBar)}',
                  style: serif(96, color: cream),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _BoardPainter extends CustomPainter {
  _BoardPainter(this.exercise, this.instrument, this.elapsed, this.feedback)
    : marked = feedback?.length ?? 0;

  final Exercise exercise;
  final Instrument instrument;
  final double elapsed;
  final Map<String, NoteFeedback>? feedback;
  final int marked;

  @override
  void paint(Canvas canvas, Size size) {
    // Dây trầm ở trên, giống nhìn đàn từ phía người gảy.
    final strings =
        instrument.pitches.entries
            .where((string) => string.key.$1 != 'fa')
            .toList()
          ..sort((a, b) => a.value.compareTo(b.value));
    if (strings.isEmpty) return;
    final row = size.height / strings.length;
    double rowOf((String, int) key) =>
        row *
        (strings.indexWhere(
              (s) => s.key == (key.$1 == 'fa' ? ('cong', -1) : key),
            ) +
            0.5);
    final sounding = {
      for (final event in exercise.events)
        if (event.note.symbol != null &&
            elapsed >= event.tone.start &&
            elapsed < event.tone.start + event.tone.duration)
          (event.note.symbol!, event.note.octave),
    };

    final line = Paint();
    for (final (index, string) in strings.indexed) {
      final y = row * (index + 0.5);
      final on = sounding.contains(string.key);
      canvas.drawLine(
        Offset(_padWidth, y),
        Offset(size.width, y),
        line
          ..color = on ? gold : stringColor.withValues(alpha: 0.45)
          ..strokeWidth = on ? 3 : 1.4,
      );
      final pad = RRect.fromRectAndCorners(
        Rect.fromLTWH(0, row * index + 1.5, _padWidth, row - 3),
        topRight: const Radius.circular(12),
        bottomRight: const Radius.circular(12),
      );
      canvas.drawRRect(pad, Paint()..color = noteColor(solfege(string.value)));
      // Dây đang tới lượt: viền vàng đậm quanh ô.
      if (on) {
        canvas.drawRRect(
          pad,
          Paint()
            ..color = gold
            ..style = PaintingStyle.stroke
            ..strokeWidth = 3.5,
        );
      }
      _text(
        canvas,
        '${stringNumber(instrument, string.value)}  ${solfege(string.value)}',
        Offset(_padWidth / 2, y),
        jadeDeep,
        (row * 0.38).clamp(9, 15).toDouble(),
      );
    }

    final speed = (size.width - _padWidth) / _lookAhead;
    final radius = (row * 0.4).clamp(6, 17).toDouble();
    for (final event in exercise.events) {
      final symbol = event.note.symbol;
      if (symbol == null) continue;
      final start = _padWidth + (event.tone.start - elapsed) * speed;
      final end = start + event.tone.duration * speed;
      if (end < _padWidth || start > size.width + radius) continue;
      final y = rowOf((symbol, event.note.octave));
      final mark = feedback?[event.note.id];
      final color = mark == null
          ? noteColor(solfege(instrument.pitches[(symbol, event.note.octave)]!))
          : mark.rhythm == Rhythm.on && mark.pitch == Pitch.right
          ? _right
          : _wrong;
      final head = Offset(start < _padWidth ? _padWidth : start, y);
      // Vệt dài theo trường độ của nốt.
      canvas.drawLine(
        head,
        Offset(end - radius, y),
        Paint()
          ..color = color.withValues(alpha: 0.28)
          ..strokeWidth = radius * 1.3
          ..strokeCap = StrokeCap.round,
      );
      canvas.drawCircle(
        head,
        radius * 1.45,
        Paint()..color = color.withValues(alpha: 0.2),
      );
      canvas.drawCircle(head, radius, Paint()..color = color);
    }
  }

  void _text(
    Canvas canvas,
    String text,
    Offset center,
    Color color,
    double size,
  ) {
    final painter = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          color: color,
          fontSize: size,
          fontWeight: FontWeight.w700,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    painter.paint(
      canvas,
      center - Offset(painter.width / 2, painter.height / 2),
    );
    painter.dispose();
  }

  @override
  bool shouldRepaint(_BoardPainter old) =>
      old.elapsed != elapsed ||
      old.exercise != exercise ||
      old.marked != marked;
}
