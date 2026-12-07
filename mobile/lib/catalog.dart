import 'dart:convert';

import 'package:flutter/services.dart';

typedef _Row = Map<String, Object?>;

const noteNames = {
  'ho': 'Hò',
  'xu': 'Xự',
  'xang': 'Xang',
  'xe': 'Xê',
  'cong': 'Cống',
};

typedef Note = ({
  String id,
  int bar,
  double beat,
  double length,
  String? symbol,
  int octave,
});
typedef Section = ({String code, String name, int firstBar, int lastBar});

class Instrument {
  const Instrument(this.id, this.name, this.pitches, this.reference);

  final String id;
  final String name;
  final Map<(String, int), double> pitches;
  final (String symbol, int octave) reference;
}

class Song {
  const Song({
    required this.code,
    required this.title,
    required this.version,
    required this.bpm,
    required this.beatsPerBar,
    required this.bars,
    required this.sections,
    required this.notes,
    required this.gradedInstruments,
  });

  final String code;
  final String title;
  final int version;
  final int bpm;
  final int beatsPerBar;
  final int bars;
  final List<Section> sections;
  final List<Note> notes;
  final Set<String> gradedInstruments;
}

class Catalog {
  const Catalog(this.songs, this.instruments);

  final List<Song> songs;
  final List<Instrument> instruments;

  static Future<Catalog> load() async {
    final raw = await rootBundle.loadString(
      'packages/dtlps_catalog/PrototypeV1.json',
    );
    final data = jsonDecode(raw) as _Row;
    List<_Row> rows(String name) => (data[name] as List).cast<_Row>();
    final notes = rows('notes');
    final sections = rows('segments');
    final pairs = rows('song_version_configs');
    final mappings = rows('string_mappings');
    final versions = rows('song_versions')
        .where((row) => row['status'] == 'published');
    final songs = <Song>[];
    for (final song in rows('songs')) {
      final published =
          versions.where((row) => row['song_id'] == song['id']).toList()..sort(
            (a, b) => (b['version'] as int).compareTo(a['version'] as int),
          );
      if (published.isEmpty) continue;
      final version = published.first;
      final id = version['id'];
      songs.add(
        Song(
          code: song['code'] as String,
          title: song['title'] as String,
          version: version['version'] as int,
          bpm: version['tempo_bpm'] as int,
          beatsPerBar: version['beats_per_bar'] as int,
          bars: version['measure_count'] as int,
          sections: sections
              .where((row) => row['song_version_id'] == id)
              .map(
                (row) => (
                  code: row['code'] as String,
                  name: row['label'] as String,
                  firstBar: row['start_measure'] as int,
                  lastBar: row['end_measure'] as int,
                ),
              )
              .toList(),
          notes:
              notes
                  .where((row) => row['song_version_id'] == id)
                  .map(
                    (row) => (
                      id: row['code'] as String,
                      bar: row['measure'] as int,
                      beat: (row['beat_start'] as num).toDouble(),
                      length: (row['duration_beats'] as num).toDouble(),
                      symbol: row['symbol'] as String?,
                      octave: row['octave'] as int? ?? 0,
                    ),
                  )
                  .toList()
                ..sort(
                  (a, b) => a.bar == b.bar
                      ? a.beat.compareTo(b.beat)
                      : a.bar.compareTo(b.bar),
                ),
          gradedInstruments: pairs
              .where(
                (row) =>
                    row['song_version_id'] == id &&
                    row['status'] == 'published',
              )
              .map((row) => row['instrument_config_id'] as String)
              .toSet(),
        ),
      );
    }

    final instruments = rows('instrument_configs').map((row) {
      final id = row['id'] as String;
      final strings = mappings.where(
        (entry) => entry['instrument_config_id'] == id,
      );
      final reference = strings.singleWhere(
        (entry) => entry['is_reference'] == true,
      );
      return Instrument(
        id,
        row['name'] as String,
        {
          for (final entry in strings)
            (entry['symbol'] as String, entry['octave'] as int):
                (entry['target_hz'] as num).toDouble(),
        },
        (reference['symbol'] as String, reference['octave'] as int),
      );
    }).toList();
    if (songs.isEmpty || instruments.isEmpty) {
      throw const FormatException('Danh mục bài tập trống');
    }
    return Catalog(songs, instruments);
  }
}
