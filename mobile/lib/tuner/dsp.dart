// Bộ dò cho màn Nốt đàn: cùng ngưỡng với bộ chấm, thêm lọc DC và cao độ trực tiếp.
import 'dart:math' as math;
import 'dart:typed_data';

import '../practice/audio_signal.dart' show estimatePitch;

sealed class Reading {
  const Reading();
}

/// Mức tín hiệu, khoảng 50 ms một lần. [hz] là cao độ đang nghe được (null nếu im hoặc không rõ).
class Meter extends Reading {
  const Meter(this.rms, this.peak, this.noise, this.hz);
  final double rms, peak, noise;
  final double? hz;
}

/// Một cú gảy. [at] tính bằng giây từ lúc bắt đầu nghe.
class Pluck extends Reading {
  const Pluck(this.at, this.hz);
  final double at;
  final double? hz;
}

class TunerDetector {
  TunerDetector(this.rate)
    : _stride = math.max(1, (rate / 12000).round()),
      _window = (rate * 0.008).round(),
      _dcPole = 1 - (2 * math.pi * 20) / rate {
    _recent = Float32List((rate / _stride * 0.064).round());
  }

  final int rate;
  final int _stride, _window;
  final double _dcPole;
  late final Float32List _recent;
  int _recentCount = 0;
  int _frame = 0;
  double _sum = 0, _difference = 0, _previous = 0, _peak = 0, _level = 0;
  double _envelope = 0,
      _brightness = 0,
      _noise = 0.002,
      _dcInput = 0,
      _dcOutput = 0;
  int _count = 0, _windows = 0;
  double _lastOnset = double.negativeInfinity;
  double _pendingAt = 0;
  Float32List? _pending;
  int _written = 0, _nextFrame = 0;

  void read(Float32List samples, void Function(Reading) publish) {
    for (final raw in samples) {
      _dcOutput = raw - _dcInput + _dcPole * _dcOutput;
      _dcInput = raw;
      final value = _dcOutput;
      final position = _frame++;

      if (position % _stride == 0) {
        _recent[_recentCount++ % _recent.length] = raw;
      }
      final pending = _pending;
      if (pending != null && position >= _nextFrame) {
        pending[_written++] = raw;
        _nextFrame += _stride;
        if (_written == pending.length) {
          publish(Pluck(_pendingAt, estimatePitch(pending, rate / _stride)));
          _pending = null;
        }
      }

      _sum += value * value;
      final difference = value - _previous;
      _difference += difference * difference;
      _previous = value;
      _peak = math.max(_peak, value.abs());
      if (++_count == _window) _observe(position + 1, publish);
    }
  }

  void _observe(int frame, void Function(Reading) publish) {
    final rms = math.sqrt(_sum / _window);
    final bright = math.sqrt(_difference / _window);
    final at = (frame - _window) / rate;
    _windows += 1;
    final warm = _windows > 16;
    final attack =
        rms > _envelope * 1.65 ||
        (rms > _envelope * 1.18 && bright > _brightness * 2.25);
    if (warm &&
        attack &&
        rms > math.max(0.007, _noise * 3.5) &&
        at - _lastOnset > 0.14 &&
        _pending == null) {
      _lastOnset = at;
      _pendingAt = at;
      _pending = Float32List(_recent.length);
      _written = 0;
      _nextFrame = frame + (rate * 0.012).round();
    }
    if (!warm || rms < _noise * 1.8) _noise += (rms - _noise) * 0.13;
    _envelope += (rms - _envelope) * 0.27;
    _brightness += (bright - _brightness) * 0.27;
    _level = math.max(rms, _level);
    _sum = 0;
    _difference = 0;
    _count = 0;

    if (_windows % 6 == 0) {
      final audible =
          _level > math.max(0.007, _noise * 2.5) &&
          _recentCount >= _recent.length;
      publish(
        Meter(
          _level,
          _peak,
          _noise,
          audible ? estimatePitch(_latest(), rate / _stride) : null,
        ),
      );
      _level = 0;
      _peak = 0;
    }
  }

  Float32List _latest() {
    final start = _recentCount % _recent.length;
    return Float32List(_recent.length)
      ..setRange(0, _recent.length - start, _recent, start)
      ..setRange(_recent.length - start, _recent.length, _recent);
  }
}
