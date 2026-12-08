// Lý cây đa (dân ca Quan họ Bắc Ninh), chép theo giáo trình đàn tranh: 20 ô nhịp 4/4.
// Bài nằm trong app vì API chỉ nhận 16 ô và chưa có nốt Fa nhấn, song thanh, vuốt á.
import 'dart:math' as math;

import 'catalog.dart';
import 'practice/scoring.dart';

// Mỗi nốt: tên[/số phách][@ngón]. "-" nghỉ, "~" ngân (dấu nối), "VA" vuốt á.
// Hoa thị "*" là gảy song thanh cùng nốt thấp hơn một quãng tám.
const _chord = 'C*@1+3';
const _bar4 = 'E@1 D@1 C@2 D@1';
const _bar5 = 'C@2 C@2 D@1 C/0.5@2 D/0.5@2';
const _bars = [
  '-/2 C/2@2',
  'D/2@1 D@1 C/0.5@2 D/0.5@2',
  'E/2@1 D@1 C/0.5@2 D/0.5@2',
  _bar4,
  _bar5,
  _bar4,
  _bar5,
  _bar4,
  'C/4@2',
  '~ VA C@2 E@1',
  'D/1.5@1 D/0.5@1 C@2 E@1',
  'D@1 C@1 G@2 G@2',
  '~ $_chord $_chord G*@1+3',
  'G*/2@1+3 ~ C@1',
  'G/1.5@2 C/0.5@1 A@1 G@1',
  'F@2 F@2 A@1 G/0.5@2 A/0.5@2',
  'C@1 A@1 G@2 A@1',
  'G@2 G@2 A@1 G/0.5@2 A/0.5@2',
  'C@1 A@1 G@2 A@1',
  'G/4@2',
];

const _strings = {
  'G': ('ho', 0),
  'A': ('xu', 0),
  'C': ('xang', 0),
  'D': ('xe', 0),
  'E': ('cong', 0),
  // Nốt Fa không có dây riêng: nhấn dây Mi trầm.
  'F': ('fa', -1),
};

enum Technique { hold, sweep, double, press }

typedef Mark = ({String? finger, Technique? technique});

final _book = _parse();
Map<String, Mark> get bookMarks => _book.$2;

(List<Note>, Map<String, Mark>) _parse() {
  final notes = <Note>[];
  final marks = <String, Mark>{};
  for (final (index, bar) in _bars.indexed) {
    var beat = 0.0;
    for (final (position, token) in bar.split(' ').indexed) {
      final parts = token.split('@');
      final [name, ...length] = parts.first.split('/');
      final chord = name.endsWith('*');
      final string = _strings[name.replaceAll('*', '')];
      final duration = length.isEmpty ? 1.0 : double.parse(length.first);
      final id = 'lcd-${index + 1}-$position';
      notes.add((
        id: id,
        bar: index + 1,
        beat: beat,
        length: duration,
        symbol: string?.$1,
        octave: string?.$2 ?? 0,
      ));
      marks[id] = (
        finger: parts.length > 1 ? parts[1] : null,
        technique: switch (name) {
          '~' => Technique.hold,
          'VA' => Technique.sweep,
          'F' => Technique.press,
          _ => chord ? Technique.double : null,
        },
      );
      beat += duration;
    }
    assert(beat == 4, 'Ô ${index + 1} có $beat phách');
  }
  return (notes, marks);
}

Song lyCayDa(String danTranh) => Song(
  code: 'ly-cay-da',
  title: 'Lý cây đa',
  version: 1,
  // Sách không ghi tốc độ.
  bpm: 80,
  beatsPerBar: 4,
  bars: _bars.length,
  sections: const [
    (code: 'ca-bai', name: 'Cả bài', firstBar: 1, lastBar: 20),
    (code: 'cau-1', name: 'Câu 1', firstBar: 1, lastBar: 10),
    (code: 'cau-2', name: 'Câu 2', firstBar: 11, lastBar: 20),
  ],
  notes: _book.$1,
  gradedInstruments: {danTranh},
);

/// Tiếng mẫu, thêm nốt trầm khi song thanh và lướt dây khi vuốt á.
List<Tone> sampleTones(Exercise exercise, Instrument instrument) {
  // Vuốt á: lướt nhanh các dây từ cao xuống rồi đáp vào nốt kế tiếp.
  List<Tone> sweep(int index) {
    final rest = exercise.events[index].tone;
    final landing = exercise.events
        .skip(index + 1)
        .map((event) => event.tone.hz)
        .whereType<double>()
        .firstOrNull;
    final strings = [
      for (final string in instrument.pitches.entries)
        if (string.key.$1 != 'fa' && string.value > (landing ?? 0) + 1)
          string.value,
    ]..sort((a, b) => b.compareTo(a));
    if (strings.isEmpty) return const [];
    // Mỗi dây cách nhau 45 ms, dồn về cuối phách để liền với nốt sau.
    final gap = math.min(0.045, rest.duration / strings.length);
    final start = rest.start + rest.duration - gap * strings.length;
    return [
      for (final (step, hz) in strings.indexed)
        (start: start + step * gap, duration: 0.1, hz: hz),
    ];
  }

  // Dấu nối kéo dài tiếng của nốt trước.
  double held(int index) {
    final next = index + 1;
    return next < exercise.events.length &&
            bookMarks[exercise.events[next].note.id]?.technique ==
                Technique.hold
        ? exercise.events[next].tone.duration
        : 0;
  }

  return [
    for (final (index, event) in exercise.events.indexed) ...[
      (
        start: event.tone.start,
        duration: event.tone.duration + held(index),
        hz: event.tone.hz,
      ),
      if (bookMarks[event.note.id]?.technique == Technique.double)
        (
          start: event.tone.start,
          duration: event.tone.duration + held(index),
          hz: event.tone.hz! / 2,
        ),
      if (bookMarks[event.note.id]?.technique == Technique.sweep)
        ...sweep(index),
    ],
  ];
}
