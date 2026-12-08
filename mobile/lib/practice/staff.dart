// Khuông nhạc khóa Sol: mỗi widget vẽ một ô nhịp, ghép lại thành dòng như trang sách.
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../catalog.dart';
import '../ly_cay_da.dart';
import '../widgets.dart';
import 'scoring.dart';

const _gap = 9.0; // Khoảng cách hai dòng kẻ.
const _top = 40.0; // Dòng kẻ trên cùng.
const _bottom = _top + 4 * _gap;
const _height = 128.0;
const clefWidth = 34.0;
const timeWidth = 18.0;

/// Bậc trên khuông, 0 là dòng dưới cùng (Mi4).
int _step(double hz) {
  final name = letterName(hz);
  final octave = int.parse(name[name.length - 1]);
  return octave * 7 + 'CDEFGAB'.indexOf(name[0]) - 30;
}

double _y(int step) => _bottom - step * _gap / 2;

class StaffBar extends StatelessWidget {
  const StaffBar({
    super.key,
    required this.number,
    required this.song,
    required this.exercise,
    required this.instrument,
    required this.active,
    required this.score,
    required this.clef,
  });

  final int number;
  final Song song;
  final Exercise exercise;
  final Instrument instrument;
  final String? active;
  final Score? score;
  final bool clef;

  @override
  Widget build(BuildContext context) {
    final notes = [
      for (final event in exercise.events)
        if (event.note.bar == number) event.note,
    ];
    final playing = notes.any((note) => note.id == active) ? active : null;
    final first = number == exercise.firstBar;
    return Semantics(
      label:
          'Ô nhịp $number: ${notes.map((note) {
            final hz = instrument.pitches[(note.symbol, note.octave)];
            return hz == null ? 'nghỉ' : solfege(hz);
          }).join(', ')}',
      selected: playing != null,
      child: TweenAnimationBuilder<double>(
        // Đổi key theo nốt để mỗi nốt tới lượt đều nảy lại từ đầu.
        key: ValueKey(playing),
        tween: Tween(begin: 0, end: 1),
        duration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 700),
        curve: Curves.linear,
        builder: (context, pulse, child) => CustomPaint(
          size: const Size.fromHeight(_height),
          painter: _StaffPainter(
            this,
            notes,
            playing,
            pulse,
            first: first,
            last: number == exercise.lastBar,
            feedback: Map.of(score?.feedback ?? const {}),
          ),
        ),
      ),
    );
  }
}

class _StaffPainter extends CustomPainter {
  _StaffPainter(
    this.bar,
    this.notes,
    this.active,
    this.pulse, {
    required this.first,
    required this.last,
    required this.feedback,
  });

  final StaffBar bar;
  final List<Note> notes;
  final String? active;
  final double pulse;
  final bool first;
  final bool last;
  final Map<String, NoteFeedback> feedback;

  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..color = muted
      ..strokeWidth = 1;
    for (var i = 0; i < 5; i++) {
      final y = _top + i * _gap;
      canvas.drawLine(Offset(0, y), Offset(size.width, y), line);
    }
    var left = 0.0;
    if (bar.clef) {
      _clef(canvas);
      left = clefWidth;
      _text(canvas, '${bar.number}', const Offset(6, 8), 11, muted);
    }
    if (first) {
      final beats = '${bar.song.beatsPerBar}';
      for (final (digit, y) in [(beats, _top + _gap), ('4', _top + 3 * _gap)]) {
        _text(canvas, digit, Offset(left + 7, y), 19, jadeDeep);
      }
      left += timeWidth;
    }
    final end = size.width - 1;
    canvas.drawLine(Offset(end, _top), Offset(end, _bottom), line);
    if (last) {
      canvas.drawRect(Rect.fromLTRB(end - 3, _top, end + 1, _bottom), line);
      canvas.drawLine(Offset(end - 6, _top), Offset(end - 6, _bottom), line);
    }

    final beats = bar.song.beatsPerBar;
    final width = size.width - left - 16;
    double x(Note note) => left + 11 + width * note.beat / beats;

    // Hai móc đơn trong cùng một phách thì nối bằng một vạch.
    final beams = <String, Note>{};
    for (var i = 0; i + 1 < notes.length; i++) {
      final a = notes[i], b = notes[i + 1];
      if (a.length == 0.5 &&
          b.length == 0.5 &&
          a.beat == a.beat.floorToDouble() &&
          a.symbol != null &&
          b.symbol != null) {
        beams[a.id] = b;
        beams[b.id] = a;
      }
    }

    for (final note in notes) {
      final mark = bookMarks[note.id];
      final center = x(note);
      final playing = note.id == active;
      canvas.save();
      if (playing || beams[note.id] != null && beams[note.id]!.id == active) {
        canvas.translate(0, -_jump(pulse));
      }
      final result = feedback[note.id];
      final ink = playing
          ? jade
          : result == null
          ? jadeDeep
          : result.rhythm == Rhythm.on && result.pitch == Pitch.right
          ? success
          : warning;
      final paint = Paint()
        ..color = ink
        ..strokeWidth = 1.4;

      if (mark?.technique == Technique.sweep) {
        canvas.drawLine(
          Offset(center, _top - 8),
          Offset(center, _bottom - 4),
          paint..strokeWidth = 2,
        );
        canvas.drawPath(
          Path()
            ..moveTo(center - 5, _bottom - 6)
            ..lineTo(center + 5, _bottom - 6)
            ..lineTo(center, _bottom + 5)
            ..close(),
          paint,
        );
        canvas.restore();
        continue;
      }
      // Dấu nối: vẽ lại nốt trước và cung nối.
      final held = mark?.technique == Technique.hold;
      final source = held ? _before(note) : note;
      final hz = source == null
          ? null
          : bar.instrument.pitches[(source.symbol, source.octave)];
      if (hz == null) {
        _rest(canvas, center, note.length, paint);
        canvas.restore();
        continue;
      }
      final chord = bookMarks[source!.id]?.technique == Technique.double;
      final steps = [_step(hz), if (chord) _step(hz / 2)];
      final up = steps.reduce((a, b) => a + b) / steps.length < 4;
      final scale = playing ? 1 + _jump(pulse) / 40 : 1.0;

      for (final step in steps) {
        // Dòng kẻ phụ.
        for (var ledger = -2; ledger >= step; ledger -= 2) {
          canvas.drawLine(
            Offset(center - 9, _y(ledger)),
            Offset(center + 9, _y(ledger)),
            line,
          );
        }
        for (var ledger = 10; ledger <= step; ledger += 2) {
          canvas.drawLine(
            Offset(center - 9, _y(ledger)),
            Offset(center + 9, _y(ledger)),
            line,
          );
        }
        canvas.save();
        canvas.translate(center, _y(step));
        canvas.rotate(-0.35);
        canvas.drawOval(
          Rect.fromCenter(
            center: Offset.zero,
            width: 11.5 * scale,
            height: 8.5 * scale,
          ),
          Paint()
            ..color = ink
            ..style = note.length >= 2
                ? PaintingStyle.stroke
                : PaintingStyle.fill
            ..strokeWidth = 1.8,
        );
        canvas.restore();
        if (note.length == 1.5 || note.length == 3) {
          canvas.drawCircle(
            Offset(center + 10, _y(step.isEven ? step + 1 : step)),
            1.8,
            paint,
          );
        }
      }

      if (note.length < 4) {
        final stemX = center + (up ? 5.2 : -5.2);
        final low = steps.reduce(math.min), high = steps.reduce(math.max);
        var tip = up ? _y(high) - 3 * _gap : _y(low) + 3 * _gap;
        final other = beams[note.id];
        if (other != null) {
          // Cả cặp dùng chung độ cao đầu đuôi và chung hướng.
          final otherStep = _step(
            bar.instrument.pitches[(other.symbol, other.octave)]!,
          );
          final pairUp = (_step(hz) + otherStep) / 2 < 4;
          final pairX = center + (pairUp ? 5.2 : -5.2);
          tip = pairUp
              ? _y(math.max(_step(hz), otherStep)) - 3 * _gap
              : _y(math.min(_step(hz), otherStep)) + 3 * _gap;
          canvas.drawLine(
            Offset(pairX, _y(_step(hz))),
            Offset(pairX, tip),
            paint,
          );
          if (note.beat < other.beat) {
            canvas.drawLine(
              Offset(pairX, tip),
              Offset(x(other) + (pairUp ? 5.2 : -5.2), tip),
              Paint()
                ..color = ink
                ..strokeWidth = 3.5,
            );
          }
        } else {
          canvas.drawLine(
            Offset(stemX, _y(up ? low : high)),
            Offset(stemX, tip),
            paint,
          );
          if (note.length == 0.5) {
            final turn = up ? 1.0 : -1.0;
            canvas.drawPath(
              Path()
                ..moveTo(stemX, tip)
                ..quadraticBezierTo(
                  stemX + 9,
                  tip + 7 * turn,
                  stemX + 5,
                  tip + 18 * turn,
                ),
              Paint()
                ..color = ink
                ..style = PaintingStyle.stroke
                ..strokeWidth = 2,
            );
          }
        }
      }

      if (held) {
        // Nửa cung nối kéo về nốt trước.
        for (final step in steps) {
          final below = !up || step == steps.last && chord;
          final y = _y(step) + (below ? 8 : -8);
          canvas.drawPath(
            Path()
              ..moveTo(math.max(0, center - 30), y)
              ..quadraticBezierTo(
                center - 14,
                y + (below ? 9 : -9),
                center - 3,
                y,
              ),
            Paint()
              ..color = muted
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.5,
          );
        }
      }
      if (mark?.finger != null) {
        _text(canvas, mark!.finger!, Offset(center, _height - 10), 11, muted);
      }
      canvas.restore();
    }
    for (final note in notes) {
      if (note.id == active && note.symbol != null) {
        _sparks(canvas, x(note));
      }
    }
  }

  static double _jump(double t) =>
      t < 0.6 ? 14 * math.sin(math.pi * t / 0.6) : 0;

  /// Ba nốt nhạc nhỏ bay lên, lắc nhẹ rồi mờ dần.
  void _sparks(Canvas canvas, double x) {
    const sparks = [
      (-16.0, 0.0, jade),
      (2.0, 0.12, gold),
      (17.0, 0.24, success),
    ];
    for (final (dx, delay, color) in sparks) {
      final t = ((pulse - delay) / (1 - delay)).clamp(0.0, 1.0);
      if (t == 0 || t == 1) continue;
      final head = Offset(
        x + dx * (0.4 + t) + 3 * math.sin(t * math.pi * 3),
        _top - 2 - 34 * t,
      );
      final paint = Paint()
        ..color = color.withValues(alpha: 1 - t * t)
        ..strokeWidth = 1.6
        ..style = PaintingStyle.fill;
      canvas.drawOval(
        Rect.fromCenter(center: head, width: 7, height: 5.5),
        paint,
      );
      final tip = head + const Offset(3, -12);
      canvas.drawLine(head + const Offset(3, 0), tip, paint);
      canvas.drawLine(tip, tip + const Offset(5, 4), paint);
    }
  }

  /// Nốt được ngân tiếp, có thể nằm ở ô nhịp trước.
  Note? _before(Note held) {
    Note? previous;
    for (final note in bar.song.notes) {
      if (note.id == held.id) break;
      previous = note;
    }
    return previous;
  }

  void _rest(Canvas canvas, double x, double length, Paint paint) {
    if (length >= 2) {
      // Lặng trắng nằm trên dòng giữa, lặng tròn treo dưới dòng thứ hai.
      final top = length >= 4 ? _top + _gap : _top + 2 * _gap - 5;
      canvas.drawRect(Rect.fromLTWH(x - 6, top, 12, 5), paint);
      return;
    }
    final stroke = Paint()
      ..color = paint.color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.4;
    canvas.drawPath(
      length == 0.5
          ? (Path()
              ..moveTo(x - 4, _top + _gap + 2)
              ..quadraticBezierTo(x, _top + _gap + 7, x + 5, _top + _gap)
              ..lineTo(x - 1, _top + 3 * _gap + 2))
          : (Path()
              ..moveTo(x - 3, _top + 5)
              ..lineTo(x + 4, _top + 14)
              ..lineTo(x - 2, _top + 21)
              ..lineTo(x + 4, _top + 28)
              ..quadraticBezierTo(x - 6, _top + 25, x + 1, _top + 35)),
      stroke,
    );
  }

  // Khóa Sol vẽ bằng nét để không phụ thuộc font có ký hiệu nhạc.
  void _clef(Canvas canvas) {
    Offset p(double x, double y) => Offset(6 + x, _top + y * _gap);
    final path = Path()..moveTo(p(10, 2.9).dx, p(10, 2.9).dy);
    void curve(Offset a, Offset b, Offset c) =>
        path.cubicTo(a.dx, a.dy, b.dx, b.dy, c.dx, c.dy);
    curve(p(10, 2.3), p(17, 2.3), p(17, 3.1));
    curve(p(17, 4.3), p(2, 4.3), p(2, 2.8));
    curve(p(2, 1.4), p(17, 0.6), p(16, -0.7));
    curve(p(15.5, -2), p(8, -1.2), p(9, 0.4));
    curve(p(11, 2.4), p(13, 4), p(13.5, 5.2));
    curve(p(14, 6.3), p(6, 6.4), p(6, 5.4));
    canvas.drawPath(
      path,
      Paint()
        ..color = jadeDeep
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 1.7,
    );
    canvas.drawCircle(p(7.8, 5.3), 2.4, Paint()..color = jadeDeep);
  }

  void _text(
    Canvas canvas,
    String text,
    Offset center,
    double size,
    Color color,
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
  bool shouldRepaint(_StaffPainter old) => true;
}
