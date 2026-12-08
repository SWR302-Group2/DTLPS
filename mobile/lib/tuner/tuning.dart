// Thang Sol La Đô Rê Mi tính tương đối theo dây Sol đo được.
import 'dart:math' as math;

const noteNames = ['Sol', 'La', 'Đô', 'Rê', 'Mi'];
const _intervals = [0, 2, 5, 7, 9]; // Sol La Đô Rê Mi
const _pitchNames = [
  'C',
  'C♯',
  'D',
  'D♯',
  'E',
  'F',
  'F♯',
  'G',
  'G♯',
  'A',
  'A♯',
  'B',
];

/// Sol4: dây Hò quãng giữa.
final defaultRootHz = 440 * math.pow(2, (67 - 69) / 12).toDouble();
const minRootHz = 150.0, maxRootHz = 600.0;

double centsBetween(double hz, double reference) =>
    1200 * math.log(hz / reference) / math.ln2;

String westernName(double hz) {
  final midi = (69 + centsBetween(hz, 440) / 100).round();
  return '${_pitchNames[midi % 12]}${midi ~/ 12 - 1}';
}

double stringHz(int degree, int octave, double rootHz) =>
    rootHz * math.pow(2, (_intervals[degree] + 12 * octave) / 12);

class StringMatch {
  const StringMatch(this.degree, this.octave, this.targetHz, this.cents);
  final int degree, octave;
  final double targetHz, cents;
  String get name =>
      '${noteNames[degree]}${octave > 0
          ? ' cao'
          : octave < 0
          ? ' trầm'
          : ''}';

  /// Cùng ngưỡng 45 cent với bộ chấm trên web.
  bool get inTune => cents.abs() <= 45;
}

/// 17 dây: ba quãng ngũ cung và hai dây cao nhất.
final danTranhStrings = [
  for (var octave = -1; octave <= 1; octave++)
    for (var degree = 0; degree < noteNames.length; degree++) (degree, octave),
  (0, 2),
  (1, 2),
];

StringMatch nearestString(double hz, double rootHz) {
  StringMatch? best;
  for (final (degree, octave) in danTranhStrings) {
    final target = stringHz(degree, octave, rootHz);
    final cents = centsBetween(hz, target);
    if (best == null || cents.abs() < best.cents.abs()) {
      best = StringMatch(degree, octave, target, cents);
    }
  }
  return best!;
}

/// Ba lần gảy gần nhất phải gần nhau (30 cent) mới được lấy làm dây Hò.
double? stableRoot(List<double> heard) {
  if (heard.length < 3) return null;
  final last = heard.sublist(heard.length - 3);
  final middle = ([...last]..sort())[1];
  if (middle < minRootHz || middle > maxRootHz) return null;
  return last.every((hz) => centsBetween(hz, middle).abs() <= 30)
      ? middle
      : null;
}
