import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'dsp.dart';
import 'mic.dart';
import '../widgets.dart';
import 'tuning.dart';

const _rootKey = 'luyen-tranh.root';

class DetectorPage extends StatefulWidget {
  const DetectorPage({super.key});

  @override
  State<DetectorPage> createState() => _DetectorPageState();
}

class _DetectorPageState extends State<DetectorPage>
    with WidgetsBindingObserver {
  final _mic = Microphone();
  final List<Pluck> _plucks = [];
  bool _listening = false, _busy = false;
  double _rootHz = defaultRootHz;
  double _level = 0;
  double? _hz;
  int _quiet = 0;
  String _issue = '';
  int _octave = 0;
  ({int degree, int octave})? _locked;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    SharedPreferences.getInstance().then((prefs) {
      final stored = prefs.getDouble(_rootKey);
      if (mounted &&
          stored != null &&
          stored >= minRootHz &&
          stored <= maxRootHz) {
        setState(() => _rootHz = stored);
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _mic.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Rời app thì tắt micro.
    if (state == AppLifecycleState.paused && _listening) _toggle();
  }

  Future<void> _toggle() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _issue = '';
    });
    try {
      if (_listening) {
        await _mic.stop();
        _listening = false;
        _level = 0;
      } else {
        _listening = await _mic.start(_onReading);
        if (!_listening) _issue = 'Chưa có quyền micro. Bật quyền trong phần cài đặt quyền rồi thử lại.';
      }
    } catch (error) {
      _listening = false;
      _issue = 'Không mở được micro: $error';
    }
    if (mounted) setState(() => _busy = false);
  }

  void _onReading(Reading reading) {
    if (!mounted) return;
    setState(() {
      switch (reading) {
        case Pluck():
          _plucks.add(reading);
          if (reading.hz != null) _hz = reading.hz;
          _quiet = 0;
        case Meter():
          _level = reading.rms;
          if (reading.hz != null) {
            _hz = reading.hz;
            _quiet = 0;
          } else if (++_quiet > 40) {
            _hz = null; // im khoảng 2 giây thì xóa nốt đang hiện
          }
      }
    });
  }

  Future<void> _setRoot(double? hz) async {
    final prefs = await SharedPreferences.getInstance();
    if (hz == null) {
      await prefs.remove(_rootKey);
    } else {
      await prefs.setDouble(_rootKey, hz);
    }
    if (mounted) setState(() => _rootHz = hz ?? defaultRootHz);
  }

  @override
  Widget build(BuildContext context) {
    final candidate = stableRoot([
      for (final pluck in _plucks)
        if (pluck.hz != null) pluck.hz!,
    ]);
    final target = targetFor(_hz, _rootHz, _locked);
    // Hai dây cao nhất nằm chung nhóm dây cao.
    final octave = math.min(1, _locked?.octave ?? target?.octave ?? _octave);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
      children: [
        const PageIntro(
          icon: Icons.tune,
          eyebrow: 'LÊN DÂY',
          title: 'Lên dây đàn',
          text: 'Gảy một dây rồi vặn trục đàn đến khi kim vào giữa.',
        ),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TunerGauge(hz: _hz, rootHz: _rootHz, locked: _locked),
              const SizedBox(height: 10),
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: LinearProgressIndicator(
                  value: math.min(1, _level * 7),
                  minHeight: 6,
                  color: success,
                  backgroundColor: mint,
                  semanticsLabel: 'Mức tín hiệu micro',
                ),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: _busy ? null : _toggle,
                icon: Icon(_listening ? Icons.stop : Icons.mic),
                label: Text(_listening ? 'Dừng nghe' : 'Bắt đầu nghe'),
              ),
              if (_issue.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(_issue, style: const TextStyle(color: warning)),
                ),
            ],
          ),
        ),
        SegmentedButton<int>(
          segments: const [
            ButtonSegment(value: -1, label: Text('Dây trầm')),
            ButtonSegment(value: 0, label: Text('Dây giữa')),
            ButtonSegment(value: 1, label: Text('Dây cao')),
          ],
          selected: {octave},
          showSelectedIcon: false,
          onSelectionChanged: (value) => setState(() {
            _octave = value.single;
            _locked = null;
            _hz = null;
          }),
        ),
        const SizedBox(height: 10),
        Container(
          height: 190,
          decoration: board,
          child: Row(
            children: [
              for (final (degree, step) in danTranhStrings)
                if (math.min(1, step) == octave)
                  Expanded(child: _string(degree, step, target)),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 6, 4, 14),
          child: Text(
            _locked == null
                ? 'Tự nhận dây. Chạm một dây để chỉ lên dây đó.'
                : 'Đang lên một dây. Chạm lại để tự nhận.',
            style: const TextStyle(color: muted, fontSize: 13),
          ),
        ),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const PanelHeading(
                icon: Icons.music_note_outlined,
                title: 'Dây Sol làm mốc',
              ),
              const SizedBox(height: 10),
              Text(
                'Dây mốc: ${westernName(_rootHz)} · ${_rootHz.toStringAsFixed(1)} Hz',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              const Text(
                'Đàn lên giọng khác? Gảy dây Sol giữa 3 lần, chờ tắt giữa các lần, rồi lấy làm mốc.',
                style: TextStyle(color: muted, fontSize: 13),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [
                  OutlinedButton(
                    onPressed: candidate == null
                        ? null
                        : () => _setRoot(candidate),
                    child: Text(
                      candidate == null
                          ? 'Cần 3 lần gảy giống nhau'
                          : 'Lấy ${candidate.toStringAsFixed(1)} Hz làm Sol',
                    ),
                  ),
                  TextButton(
                    onPressed: () => _setRoot(null),
                    child: const Text('Về Sol4'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _string(int degree, int octave, StringTarget? target) {
    final active = target?.degree == degree && target?.octave == octave;
    final locked = _locked?.degree == degree && _locked?.octave == octave;
    final hz = stringHz(degree, octave, _rootHz);
    return Semantics(
      button: true,
      selected: locked,
      label: 'Dây ${noteNames[degree]} ${westernName(hz)}',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => setState(() {
          _locked = locked ? null : (degree: degree, octave: octave);
          _hz = null;
        }),
        child: Stack(
          alignment: Alignment.center,
          children: [
            Container(
              width: active ? 4 : 2,
              color: active ? gold : stringColor,
            ),
            Container(
              width: 42,
              height: 42,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: active ? gold : cream,
                border: Border.all(
                  color: locked ? gold : Colors.transparent,
                  width: 3,
                ),
              ),
              child: Text(
                '${noteNames[degree]}\n${westernName(hz)}',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: jadeDeep,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

typedef StringTarget = ({int degree, int octave, double cents});

/// Dây đang lên: dây người dùng chọn, hoặc dây gần tiếng vừa nghe nhất.
StringTarget? targetFor(
  double? hz,
  double rootHz,
  ({int degree, int octave})? locked,
) {
  if (locked != null) {
    final goal = stringHz(locked.degree, locked.octave, rootHz);
    return (
      degree: locked.degree,
      octave: locked.octave,
      cents: hz == null ? double.nan : centsBetween(hz, goal),
    );
  }
  if (hz == null) return null;
  final match = nearestString(hz, rootHz);
  return (degree: match.degree, octave: match.octave, cents: match.cents);
}

/// Lên dây cần chặt hơn ngưỡng 45 cent của bộ chấm.
const tunedCents = 10;

class TunerGauge extends StatelessWidget {
  const TunerGauge({
    super.key,
    required this.hz,
    required this.rootHz,
    this.locked,
  });

  final double? hz;
  final double rootHz;
  final ({int degree, int octave})? locked;

  @override
  Widget build(BuildContext context) {
    final value = hz;
    final target = targetFor(value, rootHz, locked);
    final cents = value == null ? null : target?.cents;
    final tuned = cents != null && cents.abs() <= tunedCents;
    final color = cents == null
        ? muted
        : tuned
        ? success
        : warning;
    final advice = cents == null
        ? 'Gảy một dây để bắt đầu'
        : tuned
        ? 'Đúng dây'
        : cents < 0
        ? 'Thấp, vặn căng thêm'
        : 'Cao, nới bớt dây';
    return Semantics(
      liveRegion: true,
      child: Column(
        children: [
          SizedBox(
            height: 150,
            width: double.infinity,
            child: CustomPaint(
              painter: _ArcPainter(cents, color),
              child: Align(
                alignment: Alignment.bottomCenter,
                child: Text(
                  target == null ? '—' : noteNames[target.degree],
                  style: serif(46, color: target == null ? muted : jadeDeep),
                ),
              ),
            ),
          ),
          Text(
            value == null
                ? ' '
                : '${value.toStringAsFixed(1)} Hz · ${westernName(value)}'
                      '${cents == null ? '' : ' · ${signedCents(cents)}'}',
            style: const TextStyle(color: muted),
          ),
          Text(
            advice,
            style: TextStyle(
              color: color,
              fontSize: 17,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

String signedCents(double cents) =>
    '${cents.round() > 0 ? '+' : ''}${cents.round()} cent';

class _ArcPainter extends CustomPainter {
  const _ArcPainter(this.cents, this.color);

  final double? cents;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height - 12);
    final radius = math.min(size.width / 2 - 8, size.height - 22);
    // -50 cent ở bên trái, +50 cent ở bên phải.
    Offset at(double value, double r) {
      final angle = -math.pi / 2 + value / 50 * math.pi * 0.42;
      return center + Offset(math.cos(angle), math.sin(angle)) * r;
    }

    final paint = Paint()..strokeCap = StrokeCap.round;
    for (var value = -50; value <= 50; value += 5) {
      final good = value.abs() <= tunedCents;
      paint
        ..color = good ? success : line
        ..strokeWidth = value % 25 == 0 ? 4 : 2.5;
      canvas.drawLine(
        at(value.toDouble(), radius - (value % 25 == 0 ? 16 : 9)),
        at(value.toDouble(), radius),
        paint,
      );
    }
    final value = cents;
    if (value != null) {
      final clamped = value.clamp(-50, 50).toDouble();
      paint
        ..color = color
        ..strokeWidth = 5;
      canvas.drawLine(at(clamped, radius - 34), at(clamped, radius + 4), paint);
    }
  }

  @override
  bool shouldRepaint(_ArcPainter old) =>
      old.cents != cents || old.color != color;
}
