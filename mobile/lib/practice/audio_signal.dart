import 'dart:math' as math;
import 'dart:typed_data';

import 'scoring.dart';

const micSampleRate = 48000;
const analysisDelay = 0.105;

// Các cửa sổ và ngưỡng theo bộ phát hiện Web Audio của luyen-tranh.
class PluckDetector {
  static const _window = 384;
  static const _stride = 4;
  int _frame = 0;
  int _count = 0;
  int _windows = 0;
  double _sum = 0;
  double _difference = 0;
  double _previous = 0;
  double _peak = 0;
  double _level = 0;
  double _envelope = 0;
  double _brightness = 0;
  double _noise = 0.002;
  double _lastOnset = -double.infinity;
  Float32List? _pitchSamples;
  int _written = 0;
  int _nextSample = 0;

  void read(
    Uint8List bytes,
    void Function(double at, double? hz) pluck,
    void Function(double at, double rms, double peak, double noise) meter,
  ) {
    if (bytes.length.isOdd) {
      throw const FormatException('PCM 16-bit thiếu byte');
    }
    final data = ByteData.sublistView(bytes);
    for (var i = 0; i < data.lengthInBytes; i += 2) {
      final value = data.getInt16(i, Endian.little) / 32768;
      final pitchSamples = _pitchSamples;
      if (pitchSamples != null && _frame >= _nextSample) {
        pitchSamples[_written++] = value;
        _nextSample += _stride;
        if (_written == pitchSamples.length) {
          _pitchSamples = null;
          pluck(
            _lastOnset,
            estimatePitch(pitchSamples, micSampleRate / _stride),
          );
        }
      }
      final delta = value - _previous;
      _sum += value * value;
      _difference += delta * delta;
      _previous = value;
      _peak = math.max(_peak, value.abs());
      _frame++;
      if (++_count != _window) continue;

      final rms = math.sqrt(_sum / _window);
      final bright = math.sqrt(_difference / _window);
      final at = (_frame - _window) / micSampleRate;
      final warm = ++_windows > 16;
      final attack =
          rms > _envelope * 1.65 ||
          (rms > _envelope * 1.18 && bright > _brightness * 2.25);
      if (warm &&
          attack &&
          rms > math.max(0.007, _noise * 3.5) &&
          at - _lastOnset > 0.14 &&
          _pitchSamples == null) {
        _lastOnset = at;
        _pitchSamples = Float32List(768);
        _written = 0;
        _nextSample = _frame + 576;
      }
      if (!warm || rms < _noise * 1.8) _noise += (rms - _noise) * 0.13;
      _envelope += (rms - _envelope) * 0.27;
      _brightness += (bright - _brightness) * 0.27;
      _level = math.max(rms, _level);
      _sum = 0;
      _difference = 0;
      _count = 0;
      if (_windows % 6 == 0) {
        meter(_frame / micSampleRate, _level, _peak, _noise);
        _level = 0;
        _peak = 0;
      }
    }
  }
}

double? estimatePitch(Float32List samples, double rate) {
  final minimum = math.max(2, (rate / 1450).floor());
  final maximum = math.min((rate / 82).ceil(), samples.length ~/ 2 - 1);
  if (maximum <= minimum) return null;
  final scores = Float32List(maximum + 1)..[0] = 1;
  var cumulative = 0.0;
  for (var lag = 1; lag <= maximum; lag++) {
    var difference = 0.0;
    for (var i = 0; i < samples.length - maximum; i++) {
      final delta = samples[i] - samples[i + lag];
      difference += delta * delta;
    }
    cumulative += difference;
    scores[lag] = cumulative > 0 ? difference * lag / cumulative : 1;
  }
  for (var lag = minimum; lag < maximum; lag++) {
    if (scores[lag] >= 0.17) continue;
    while (lag < maximum - 1 && scores[lag + 1] < scores[lag]) {
      lag++;
    }
    final left = scores[lag - 1];
    final right = scores[lag + 1];
    final curvature = left - 2 * scores[lag] + right;
    final correction = curvature > 0
        ? ((left - right) / (2 * curvature)).clamp(-0.5, 0.5)
        : 0;
    return rate / (lag + correction);
  }
  return null;
}

Uint8List renderSample(({List<Tone> tones, double duration}) sample) {
  const rate = 24000;
  const harmonics = [1.0, 0.31, 0.14, 0.08];
  final mix = Float32List(((sample.duration + 0.16) * rate).ceil());
  for (final tone in sample.tones) {
    final hz = tone.hz;
    if (hz == null) continue;
    final start = (tone.start * rate).round();
    final duration = math.min(1.5, tone.duration + 0.16);
    for (var harmonic = 0; harmonic < harmonics.length; harmonic++) {
      final end = duration / (1 + harmonic * 0.32);
      final frequency = 2 * math.pi * hz * (harmonic + 1) / rate;
      final amplitude = harmonics[harmonic] * 0.16;
      final decay = math.log(0.0001 / amplitude) / (end - 0.006);
      final length = math.min(mix.length - start, (end * rate).ceil());
      for (var frame = 0; frame < length; frame++) {
        final time = frame / rate;
        final gain = time < 0.006
            ? time / 0.006
            : math.exp(decay * (time - 0.006));
        mix[start + frame] += math.sin(frame * frequency) * amplitude * gain;
      }
    }
  }

  final bytes = Uint8List(44 + 2 * mix.length);
  final header = ByteData.sublistView(bytes);
  const little = Endian.little;
  bytes.setRange(0, 4, 'RIFF'.codeUnits);
  header.setUint32(4, bytes.length - 8, little);
  bytes.setRange(8, 16, 'WAVEfmt '.codeUnits);
  header.setUint32(16, 16, little);
  header.setUint16(20, 1, little);
  header.setUint16(22, 1, little);
  header.setUint32(24, rate, little);
  header.setUint32(28, rate * 2, little);
  header.setUint16(32, 2, little);
  header.setUint16(34, 16, little);
  bytes.setRange(36, 40, 'data'.codeUnits);
  header.setUint32(40, mix.length * 2, little);
  for (var i = 0; i < mix.length; i++) {
    header.setInt16(44 + i * 2, (mix[i].clamp(-1, 1) * 32767).round(), little);
  }
  return bytes;
}
