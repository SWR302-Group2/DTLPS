import 'dart:math' as math;

import '../catalog.dart';
import '../ly_cay_da.dart';

typedef Tone = ({double start, double duration, double? hz});

/// Khoảng tốc độ người học chọn được, tính theo % tốc độ gốc.
const minTempo = 50;
const maxTempo = 150;

class Exercise {
  Exercise(Song song, Section section, Instrument instrument, int tempoPercent)
    : beatSeconds = 60 / (song.bpm * tempoPercent / 100),
      firstBar = section.firstBar,
      lastBar = section.lastBar,
      beatsPerBar = song.beatsPerBar {
    events = [
      for (final note in song.notes)
        if (note.bar >= firstBar && note.bar <= lastBar)
          (
            note: note,
            tone: (
              start:
                  ((note.bar - firstBar) * beatsPerBar + note.beat) *
                  beatSeconds,
              duration: note.length * beatSeconds,
              hz: note.symbol == null
                  ? null
                  : instrument.pitches[(note.symbol!, note.octave)]!,
            ),
          ),
    ];
    final pitched = events.where((event) => event.tone.hz != null).toList();
    targets = [
      for (var i = 0; i < pitched.length; i++)
        (
          note: pitched[i].note,
          tone: pitched[i].tone,
          window: math.min(
            0.18,
            0.45 *
                math.min(
                  i == 0
                      ? double.infinity
                      : pitched[i].tone.start - pitched[i - 1].tone.start,
                  i == pitched.length - 1
                      ? double.infinity
                      : pitched[i + 1].tone.start - pitched[i].tone.start,
                ),
          ),
        ),
    ];
  }

  final double beatSeconds;
  final int firstBar;
  final int lastBar;
  final int beatsPerBar;
  late final List<({Note note, Tone tone})> events;
  late final List<({Note note, Tone tone, double window})> targets;

  double get countIn => beatsPerBar * beatSeconds;
  double get duration => (lastBar - firstBar + 1) * countIn;
  double get end => targets.isEmpty
      ? duration
      : math.max(duration, targets.last.tone.start + targets.last.window);
}

enum Rhythm {
  on('Đúng nhịp'),
  early('Sớm'),
  late('Trễ'),
  missed('Bỏ lỡ');

  const Rhythm(this.label);
  final String label;
}

enum Pitch {
  right('Đúng nốt'),
  sharp('Cao'),
  flat('Thấp'),
  unclear('Chưa rõ cao độ');

  const Pitch(this.label);
  final String label;
}

typedef NoteFeedback = ({
  Rhythm rhythm,
  Pitch? pitch,
  double? timingMs,
  double? cents,
});
typedef PracticeSummary = ({
  int total,
  int rhythmCorrect,
  int pitchCorrect,
  int missed,
  int unclear,
  int extras,
});

int percent(int correct, int total) =>
    total == 0 ? 0 : (100 * correct / total).round();

class Score {
  Score(this.exercise);

  final Exercise exercise;
  final feedback = <String, NoteFeedback>{};
  final _extrasByMeasure = <int, int>{};
  int extras = 0;

  void add(double seconds, double? hz) {
    if (!seconds.isFinite) return;
    for (final target in exercise.targets) {
      final delta = seconds - target.tone.start;
      if (delta.abs() > target.window) continue;
      if (feedback.containsKey(target.note.id)) break;
      final ms = delta * 1000;
      var cents = hz != null && hz > 0 && hz.isFinite
          ? 1200 * math.log(hz / target.tone.hz!) / math.ln2
          : null;
      // Song thanh: bộ dò có thể nghe ra nốt thấp hơn một quãng tám.
      if (bookMarks[target.note.id]?.technique == Technique.double &&
          cents != null &&
          (cents + 1200).abs() <= 45) {
        cents += 1200;
      }
      final rhythm = ms.abs() <= 100.000001
          ? Rhythm.on
          : (ms < 0 ? Rhythm.early : Rhythm.late);
      final pitch = cents == null
          ? Pitch.unclear
          : cents.abs() <= 45.000001
          ? Pitch.right
          : (cents > 0 ? Pitch.sharp : Pitch.flat);
      feedback[target.note.id] = (
        rhythm: rhythm,
        pitch: pitch,
        timingMs: ms,
        cents: cents,
      );
      return;
    }
    // Vuốt á lướt nhiều dây, không tính là gảy thừa.
    final sweeping = exercise.events.any(
      (event) =>
          bookMarks[event.note.id]?.technique == Technique.sweep &&
          seconds >= event.tone.start - 0.1 &&
          seconds < event.tone.start + event.tone.duration,
    );
    if (!sweeping && seconds >= 0 && seconds < exercise.duration) {
      extras++;
      final bar = exercise.firstBar + (seconds / exercise.countIn).floor();
      _extrasByMeasure.update(bar, (count) => count + 1, ifAbsent: () => 1);
    }
  }

  void advance(double through) {
    for (final target in exercise.targets) {
      if (through > target.tone.start + target.window) {
        feedback.putIfAbsent(
          target.note.id,
          () =>
              (rhythm: Rhythm.missed, pitch: null, timingMs: null, cents: null),
        );
      }
    }
  }

  PracticeSummary summarize() => (
    total: exercise.targets.length,
    rhythmCorrect: feedback.values
        .where((note) => note.rhythm == Rhythm.on)
        .length,
    pitchCorrect: feedback.values
        .where((note) => note.pitch == Pitch.right)
        .length,
    missed: feedback.values
        .where((note) => note.rhythm == Rhythm.missed)
        .length,
    unclear: feedback.values
        .where((note) => note.pitch == Pitch.unclear)
        .length,
    extras: extras,
  );

  List<Map<String, int>> measureScores() => [
    for (var bar = exercise.firstBar; bar <= exercise.lastBar; bar++)
      _measureScore(bar),
  ];

  Map<String, int> _measureScore(int bar) {
    final notes = exercise.targets
        .where((target) => target.note.bar == bar)
        .map((target) => feedback[target.note.id])
        .toList();
    int rhythm(Rhythm value) =>
        notes.where((note) => note?.rhythm == value).length;
    int pitch(Pitch value) =>
        notes.where((note) => note?.pitch == value).length;
    return {
      'measure': bar,
      'targetNoteCount': notes.length,
      'onTimeNoteCount': rhythm(Rhythm.on),
      'earlyNoteCount': rhythm(Rhythm.early),
      'lateNoteCount': rhythm(Rhythm.late),
      'missedNoteCount': notes
          .where((note) => note == null || note.rhythm == Rhythm.missed)
          .length,
      'inPitchNoteCount': pitch(Pitch.right),
      'highNoteCount': pitch(Pitch.sharp),
      'lowNoteCount': pitch(Pitch.flat),
      'unclearPitchNoteCount': pitch(Pitch.unclear),
      'extraNoteCount': _extrasByMeasure[bar] ?? 0,
    };
  }
}

int? calculateOffset(List<double> onsets, double firstBeat) {
  final offsets = <double>[];
  for (var beat = 2; beat < 8; beat++) {
    double? closest;
    for (final onset in onsets) {
      final offset = (onset - firstBeat - beat) * 1000;
      if (offset.abs() <= 300 &&
          (closest == null || offset.abs() < closest.abs())) {
        closest = offset;
      }
    }
    if (closest != null) offsets.add(closest);
  }
  if (offsets.length < 5) return null;
  final offset = _median(offsets);
  if (offset.abs() > 250 ||
      _median(offsets.map((value) => (value - offset).abs()).toList()) > 40) {
    return null;
  }
  return offset.round();
}

double _median(List<double> values) {
  values.sort();
  final middle = values.length ~/ 2;
  return values.length.isOdd
      ? values[middle]
      : (values[middle - 1] + values[middle]) / 2;
}
