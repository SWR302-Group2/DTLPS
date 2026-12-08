import 'dart:convert';
import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

import '../catalog.dart';
import 'scoring.dart';

typedef Attempt = ({
  String title,
  String section,
  String instrument,
  int tempo,
  DateTime at,
  int rhythm,
  int pitch,
});

class ProgressStore {
  late final _prefs = SharedPreferencesAsync();
  static const _attempt = 'luyen-tranh.attempt.v1.';
  static const _calibration = 'luyen-tranh.calibration.v1.';
  static const _audioInput = 'luyen-tranh.audio-input.v1';

  Future<String> audioInput() async =>
      await _prefs.getString(_audioInput) ?? '';

  Future<void> saveAudioInput(String input) =>
      _prefs.setString(_audioInput, input);

  Future<int?> offsetFor(String input) async {
    final value = await _prefs.getInt('$_calibration$input');
    return value != null && value.abs() <= 250 ? value : null;
  }

  Future<void> saveOffset(String input, int offset) =>
      _prefs.setInt('$_calibration$input', offset);

  Future<void> Function(PracticeSummary) newAttempt(
    Song song,
    Section section,
    Instrument instrument,
    int tempo,
  ) {
    final at = DateTime.now();
    final id =
        '${at.microsecondsSinceEpoch}.${Random.secure().nextInt(0x7fffffff)}';
    return (summary) => _prefs.setString(
      '$_attempt$id',
      jsonEncode({
        'title': song.title,
        'version': '${song.code}:${song.version}',
        'section': section.name,
        'instrument': instrument.name,
        'tempo': tempo,
        'at': at.toUtc().toIso8601String(),
        'rhythm': percent(summary.rhythmCorrect, summary.total),
        'pitch': percent(summary.pitchCorrect, summary.total),
      }),
    );
  }

  Future<List<Attempt>> history() async {
    final rows = await _prefs.getAll();
    final results = <Attempt>[];
    for (final entry in rows.entries) {
      final raw = entry.value;
      if (!entry.key.startsWith(_attempt) || raw is! String) continue;
      try {
        final row = jsonDecode(raw);
        if (row case {
          'title': String title,
          'section': String section,
          'instrument': String instrument,
          'tempo': int tempo,
          'at': String timestamp,
          'rhythm': int rhythm,
          'pitch': int pitch,
        }) {
          final at = DateTime.tryParse(timestamp)?.toLocal();
          if (at == null ||
              tempo < minTempo ||
              tempo > maxTempo ||
              rhythm < 0 ||
              rhythm > 100 ||
              pitch < 0 ||
              pitch > 100) {
            continue;
          }
          results.add((
            title: title,
            section: section,
            instrument: instrument,
            tempo: tempo,
            at: at,
            rhythm: rhythm,
            pitch: pitch,
          ));
        }
      } on FormatException {
        continue;
      }
    }
    return results..sort((a, b) => b.at.compareTo(a.at));
  }
}
