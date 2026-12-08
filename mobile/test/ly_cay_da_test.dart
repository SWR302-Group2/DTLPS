import 'package:luyen_tranh_mobile/catalog.dart';
import 'package:luyen_tranh_mobile/ly_cay_da.dart';
import 'package:luyen_tranh_mobile/practice/scoring.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('Lý cây đa theo sách: 20 ô, Fa nhấn, song thanh và vuốt á', () async {
    final catalog = await Catalog.load();
    final tranh = catalog.instruments.first;
    final song = catalog.songs.singleWhere((song) => song.code == 'ly-cay-da');
    for (var bar = 1; bar <= 20; bar++) {
      final beats = song.notes
          .where((note) => note.bar == bar)
          .fold(0.0, (sum, note) => sum + note.length);
      expect(beats, 4, reason: 'ô $bar');
    }
    final exercise = Exercise(song, song.sections.first, tranh, 100);
    Technique? technique(String id) => bookMarks[id]?.technique;
    final press = exercise.targets.where(
      (target) => technique(target.note.id) == Technique.press,
    );
    expect(press.map((target) => target.tone.hz), [349.228, 349.228]);

    final chord = exercise.targets.firstWhere(
      (target) => technique(target.note.id) == Technique.double,
    );
    final score = Score(exercise)..add(chord.tone.start, chord.tone.hz! / 2);
    expect(score.feedback[chord.note.id]?.pitch, Pitch.right);

    final sweep = exercise.events.singleWhere(
      (event) => technique(event.note.id) == Technique.sweep,
    );
    score.add(sweep.tone.start + 0.3, 500);
    expect(score.extras, 0);
    expect(sampleTones(exercise, tranh).length, exercise.events.length + 4 + 9);
  });
}
