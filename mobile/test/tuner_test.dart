import 'dart:math' as math;
import 'dart:typed_data';

import 'package:luyen_tranh_mobile/tuner/dsp.dart';
import 'package:luyen_tranh_mobile/tuner/tuner_page.dart';
import 'package:luyen_tranh_mobile/tuner/mic.dart';
import 'package:luyen_tranh_mobile/tuner/tuning.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

const rate = 48000;

Float32List plucks(
  List<double> frequencies, {
  double gap = 1.1,
  double decay = 0.6,
  double dc = 0,
}) {
  final random = math.Random(7);
  final samples = Float32List(
    (rate * (0.5 + gap * frequencies.length + 0.5)).round(),
  );
  for (var i = 0; i < samples.length; i++) {
    samples[i] = dc + (random.nextDouble() - 0.5) * 0.004;
  }
  for (var n = 0; n < frequencies.length; n++) {
    final start = (rate * (0.5 + n * gap)).round();
    for (var i = start; i < samples.length; i++) {
      final t = (i - start) / rate;
      if (t > 3) break;
      var value = 0.0;
      const volumes = [1.0, 0.6, 0.35, 0.2];
      for (var h = 0; h < volumes.length; h++) {
        value +=
            volumes[h] *
            math.sin(2 * math.pi * frequencies[n] * (h + 1) * t) *
            math.exp(-t * (1 + h * 0.7) / decay);
      }
      samples[i] += value * 0.12 * math.min(1, t / 0.003);
    }
  }
  return samples;
}

List<Reading> detect(Float32List samples) {
  final detector = TunerDetector(rate);
  final readings = <Reading>[];
  for (var i = 0; i < samples.length; i += 960) {
    detector.read(
      Float32List.sublistView(samples, i, math.min(i + 960, samples.length)),
      readings.add,
    );
  }
  return readings;
}

void main() {
  test('hears every pluck of all fifteen strings and names it', () {
    final expected = [
      for (var octave = -1; octave <= 1; octave++)
        for (var degree = 0; degree < 5; degree++) (degree, octave),
    ];
    final found = detect(
      plucks([for (final (d, o) in expected) stringHz(d, o, defaultRootHz)]),
    ).whereType<Pluck>().toList();
    expect(found.length, expected.length);
    for (var i = 0; i < found.length; i++) {
      final match = nearestString(found[i].hz!, defaultRootHz);
      expect((match.degree, match.octave), expected[i]);
      expect(match.cents.abs(), lessThan(15));
      expect(found[i].at, closeTo(0.5 + i * 1.1, 0.05));
    }
  });

  test('microphone DC offset does not hide plucks and silence gives none', () {
    expect(
      detect(plucks([262, 294, 349], dc: 0.1)).whereType<Pluck>().length,
      3,
    );
    final silent = detect(plucks([]));
    expect(silent.whereType<Pluck>(), isEmpty);
    expect(
      silent.whereType<Meter>().every((meter) => meter.hz == null),
      isTrue,
    );
  });

  test('live meter follows a ringing string', () {
    final meters = detect(plucks([392]))
        .whereType<Meter>()
        .where((meter) => meter.hz != null)
        .toList();
    expect(meters.length, greaterThan(5));
    expect(centsBetween(meters[3].hz!, 392).abs(), lessThan(15));
  });

  test('PCM decoder keeps a sample split across two packets', () {
    final decoder = PcmDecoder();
    final first = decoder.add(Uint8List.fromList([0x00, 0x40, 0x00]));
    final second = decoder.add(Uint8List.fromList([0xC0]));
    expect(first, [0.5]);
    expect(second, [-0.5]);
  });

  test('root needs three consistent plucks inside the allowed range', () {
    expect(stableRoot([392, 392]), isNull);
    expect(stableRoot([392, 440, 392]), isNull);
    expect(stableRoot([100, 100, 100]), isNull);
    expect(stableRoot([200, 392, 392.4, 391.8]), 392);
    expect(nearestString(440, 392).name, 'La');
    expect(westernName(defaultRootHz), 'G4');
    expect(danTranhStrings, hasLength(17));
    final top = nearestString(defaultRootHz * 4, defaultRootHz);
    expect((top.degree, top.octave), (0, 2));
  });

  test('a chosen string reports how far it is from that string', () {
    expect(targetFor(null, 392, null), isNull);
    final locked = targetFor(392, 392, (degree: 1, octave: 0))!;
    expect(locked.degree, 1);
    expect(locked.cents, closeTo(-200, 0.1));
  });

  testWidgets('screen starts idle and shows the note card text', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({'luyen-tranh.root': 392.0});
    tester.view.physicalSize = const Size(400, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: DetectorPage())),
    );
    await tester.pump();
    expect(find.text('Bắt đầu nghe'), findsOneWidget);
    expect(find.text('Dây mốc: G4 · 392.0 Hz'), findsOneWidget);
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: TunerGauge(hz: 440, rootHz: 392))),
    );
    expect(find.text('La'), findsOneWidget);
  });
}
