import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../catalog.dart';
import 'practice_session.dart';
import 'progress.dart';
import 'scoring.dart';

class PracticePage extends StatefulWidget {
  const PracticePage({
    super.key,
    required this.song,
    required this.instruments,
    required this.store,
  });

  final Song song;
  final List<Instrument> instruments;
  final ProgressStore store;

  @override
  State<PracticePage> createState() => _PracticePageState();
}

class _PracticePageState extends State<PracticePage>
    with WidgetsBindingObserver {
  Song get _song => widget.song;
  late final _session = PracticeSession(widget.store);
  late Instrument _instrument = widget.instruments.first;
  late Section _section = _song.sections.first;
  late Exercise _exercise = Exercise(_song, _section, _instrument, _tempo);
  late final _barKeys = List.generate(_song.bars + 1, (_) => GlobalKey());
  final _resultKey = GlobalKey();
  int _tempo = 100;
  bool _reference = false;
  int? _visibleBar;
  PracticeSummary? _visibleResult;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) return;
    // Hộp thoại xin quyền trên iOS có thể tạm làm app inactive.
    if (state == AppLifecycleState.inactive &&
        _session.mode == PracticeMode.openingMic) {
      return;
    }
    if (_session.busy) {
      unawaited(_session.stop('Lượt tập đã dừng khi bạn rời ứng dụng.'));
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _session.dispose();
    super.dispose();
  }

  void _change(VoidCallback select) => setState(() {
    select();
    _exercise = Exercise(_song, _section, _instrument, _tempo);
    _session.reset();
  });

  void _show(GlobalKey key, {double alignment = 0.2}) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (key.currentContext case final BuildContext target) {
        Scrollable.ensureVisible(target, alignment: alignment);
      }
    });
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: _session,
    builder: (context, child) {
      final mode = _session.mode;
      final elapsed = _session.elapsed;
      final graded = _song.gradedInstruments.contains(_instrument.id);
      final moving =
          mode == PracticeMode.grading ||
          (mode == PracticeMode.sample && !_reference);
      final active = moving && elapsed != null
          ? _exercise.events
                .where(
                  (event) =>
                      elapsed >= event.tone.start &&
                      elapsed < event.tone.start + event.tone.duration,
                )
                .firstOrNull
                ?.note
          : null;
      if (active?.bar != _visibleBar) {
        _visibleBar = active?.bar;
        if (active != null) _show(_barKeys[active.bar]);
      }
      final result = _session.result;
      if (result != _visibleResult) {
        _visibleResult = result;
        if (result != null) _show(_resultKey);
      }
      final theme = Theme.of(context);
      return Scaffold(
        appBar: AppBar(title: const Text('Bài tập')),
        bottomNavigationBar: _transport(context, graded),
        body: SafeArea(
          top: false,
          bottom: false,
          child: SingleChildScrollView(
            child: Center(
              child: Container(
                width: 700,
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        _song.title,
                        style: theme.textTheme.headlineMedium,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Nhịp ${_song.beatsPerBar}/4  •  ${_song.bpm} BPM gốc',
                    ),
                    const SizedBox(height: 20),
                    DropdownButtonFormField<Section>(
                      initialValue: _section,
                      isExpanded: true,
                      decoration: const InputDecoration(
                        labelText: 'Đoạn tập',
                        border: OutlineInputBorder(),
                      ),
                      items: [
                        for (final section in _song.sections)
                          DropdownMenuItem(
                            value: section,
                            child: Text(section.name),
                          ),
                      ],
                      onChanged: _session.busy
                          ? null
                          : (section) {
                              if (section != null) {
                                _change(() => _section = section);
                              }
                            },
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<Instrument>(
                      initialValue: _instrument,
                      isExpanded: true,
                      decoration: const InputDecoration(
                        labelText: 'Nhạc cụ',
                        border: OutlineInputBorder(),
                      ),
                      items: [
                        for (final instrument in widget.instruments)
                          DropdownMenuItem(
                            value: instrument,
                            child: Text(instrument.name),
                          ),
                      ],
                      onChanged: _session.busy
                          ? null
                          : (instrument) {
                              if (instrument != null) {
                                _change(() => _instrument = instrument);
                              }
                            },
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 14,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        const Text('Tốc độ'),
                        SegmentedButton<int>(
                          segments: const [
                            ButtonSegment(value: 75, label: Text('75%')),
                            ButtonSegment(value: 100, label: Text('100%')),
                          ],
                          selected: {_tempo},
                          showSelectedIcon: false,
                          onSelectionChanged: _session.busy
                              ? null
                              : (selection) =>
                                    _change(() => _tempo = selection.single),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(
                      graded
                          ? 'Trước lượt đầu, gảy một dây theo 8 nhịp trên màn hình để hiệu chỉnh micro.'
                          : 'Cổ tranh đang hỗ trợ nghe mẫu theo cấu hình dây riêng.',
                    ),
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        TextButton.icon(
                          onPressed: _session.busy
                              ? null
                              : () {
                                  _reference = true;
                                  _session.play([
                                    (
                                      start: 0,
                                      duration: 1,
                                      hz: _instrument
                                          .pitches[_instrument.reference]!,
                                    ),
                                  ], 1);
                                },
                          icon: const Icon(Icons.volume_up_outlined),
                          label: Text(
                            'Nghe nốt ${noteNames[_instrument.reference.$1]}',
                          ),
                        ),
                        if (graded)
                          TextButton.icon(
                            onPressed: _session.busy
                                ? null
                                : () => _session.record(),
                            icon: const Icon(Icons.tune),
                            label: const Text('Hiệu chỉnh micro'),
                          ),
                      ],
                    ),
                    if (result != null) ...[
                      const SizedBox(height: 12),
                      Card(
                        key: _resultKey,
                        color: theme.colorScheme.primaryContainer,
                        elevation: 0,
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Semantics(
                                header: true,
                                child: Text(
                                  'Kết quả lượt tập',
                                  style: theme.textTheme.titleLarge,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 14,
                                runSpacing: 5,
                                children: [
                                  Text(
                                    'Đúng nhịp ${percent(result.rhythmCorrect, result.total)}%',
                                  ),
                                  Text(
                                    'Đúng cao độ ${percent(result.pitchCorrect, result.total)}%',
                                  ),
                                  Text('Bỏ lỡ ${result.missed}'),
                                  Text('Nốt thừa ${result.extras}'),
                                  Text('Chưa rõ cao độ ${result.unclear}'),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    Semantics(
                      header: true,
                      child: Text(
                        'Bản tập',
                        style: theme.textTheme.headlineSmall,
                      ),
                    ),
                    const SizedBox(height: 10),
                    for (
                      var bar = _exercise.firstBar;
                      bar <= _exercise.lastBar;
                      bar++
                    )
                      _bar(bar, active?.id),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    },
  );

  Widget _transport(BuildContext context, bool graded) {
    final mode = _session.mode;
    final elapsed = _session.elapsed;
    final status = switch (mode) {
      PracticeMode.idle => _session.message,
      PracticeMode.sample => _reference ? 'Đang nghe nốt mốc' : 'Đang nghe mẫu',
      PracticeMode.openingMic => 'Đang mở micro. Cho phép khi điện thoại hỏi.',
      PracticeMode.calibrating =>
        elapsed == null || elapsed < 0
            ? 'Chuẩn bị gảy theo nhịp'
            : 'Gảy theo nhịp ${(elapsed.floor() + 1).clamp(1, 8)}/8',
      PracticeMode.grading =>
        elapsed == null
            ? 'Chuẩn bị tập'
            : elapsed < 0
            ? 'Đếm vào ${(-elapsed / _exercise.beatSeconds).ceil().clamp(1, _exercise.beatsPerBar)}'
            : 'Đang chấm lượt tập',
      PracticeMode.closing => 'Đang kết thúc',
    };
    final theme = Theme.of(context);
    return Material(
      color: theme.colorScheme.surface,
      elevation: 2,
      child: SafeArea(
        top: false,
        child: Center(
          heightFactor: 1,
          child: Container(
            width: 700,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (status.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Semantics(liveRegion: true, child: Text(status)),
                  ),
                if (mode == PracticeMode.calibrating)
                  LinearProgressIndicator(
                    value: (_session.level * 8).clamp(0, 1).toDouble(),
                    semanticsLabel: 'Mức tín hiệu micro',
                  ),
                if (elapsed != null &&
                    (mode == PracticeMode.grading ||
                        (mode == PracticeMode.sample && !_reference)))
                  LinearProgressIndicator(
                    value: (elapsed / _exercise.duration)
                        .clamp(0, 1)
                        .toDouble(),
                    semanticsLabel: 'Tiến độ đoạn tập',
                  ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    if (mode == PracticeMode.idle) ...[
                      OutlinedButton.icon(
                        onPressed: () {
                          _reference = false;
                          _session.play(
                            _exercise.events
                                .map((event) => event.tone)
                                .toList(),
                            _exercise.duration,
                          );
                        },
                        icon: const Icon(Icons.headphones),
                        label: const Text('Nghe mẫu'),
                      ),
                      if (graded)
                        FilledButton.icon(
                          onPressed: () => _session.record(
                            attempt: (
                              exercise: _exercise,
                              save: widget.store.newAttempt(
                                _song,
                                _section,
                                _instrument,
                                _tempo,
                              ),
                            ),
                          ),
                          icon: const Icon(Icons.mic_none),
                          label: Text(
                            _session.result == null
                                ? 'Tập với micro'
                                : 'Tập lại',
                          ),
                        ),
                      if (_session.canRetrySave)
                        TextButton(
                          onPressed: _session.retrySave,
                          child: const Text('Lưu lại'),
                        ),
                    ] else if (mode != PracticeMode.closing)
                      FilledButton.icon(
                        onPressed: () => _session.stop('Đã dừng.'),
                        icon: const Icon(Icons.stop),
                        label: const Text('Dừng'),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _bar(int bar, String? active) {
    final colors = Theme.of(context).colorScheme;
    return Padding(
      key: _barKeys[bar],
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 5),
            child: Text(
              'Ô nhịp $bar',
              style: TextStyle(color: colors.onSurfaceVariant),
            ),
          ),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final event in _exercise.events.where(
                (event) => event.note.bar == bar,
              ))
                _note(event.note, event.note.id == active),
            ],
          ),
        ],
      ),
    );
  }

  Widget _note(Note note, bool active) {
    final colors = Theme.of(context).colorScheme;
    final feedback = _session.score?.feedback[note.id];
    final correct =
        feedback?.rhythm == Rhythm.on && feedback?.pitch == Pitch.right;
    final color = active
        ? colors.primary
        : correct
        ? colors.primaryContainer
        : feedback != null
        ? colors.errorContainer
        : colors.surface;
    final ink = active
        ? colors.onPrimary
        : feedback != null && !correct
        ? colors.onErrorContainer
        : colors.onSurface;
    final octave = switch (note.octave) {
      < 0 => ' quãng thấp',
      > 0 => ' quãng cao',
      _ => '',
    };
    final duration = note.length == note.length.toInt()
        ? '${note.length.toInt()}'
        : '${note.length}'.replaceAll('.', ',');
    final noteLabel = noteNames[note.symbol] ?? 'Nghỉ';
    final rhythm = feedback?.rhythm;
    final pitch = feedback?.pitch;
    return Semantics(
      selected: active,
      child: Container(
        constraints: const BoxConstraints(minWidth: 62),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: active ? color : colors.outlineVariant),
        ),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: ink),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '$noteLabel${octave.isEmpty
                    ? ''
                    : note.octave < 0
                    ? ' ↓'
                    : ' ↑'}',
                semanticsLabel: '$noteLabel$octave',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              Text(switch (rhythm) {
                Rhythm.early || Rhythm.late =>
                  '${rhythm!.label} ${feedback!.timingMs!.abs().round()} ms',
                null => '$duration phách',
                _ => rhythm.label,
              }),
              if (pitch != null)
                Text(switch (pitch) {
                  Pitch.sharp || Pitch.flat =>
                    '${pitch.label} ${feedback!.cents!.abs().round()} cent',
                  _ => pitch.label,
                }),
            ],
          ),
        ),
      ),
    );
  }
}
