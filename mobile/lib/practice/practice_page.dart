import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../catalog.dart';
import '../guide.dart';
import '../ly_cay_da.dart';
import 'practice_session.dart';
import 'progress.dart';
import 'scoring.dart';
import 'staff.dart';
import '../widgets.dart';
import 'string_board.dart';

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
  bool _staff = false;
  late final _barKeys = List.generate(_song.bars + 1, (_) => GlobalKey());
  final _resultKey = GlobalKey();
  final _sectionGuide = GlobalKey();
  final _sampleGuide = GlobalKey();
  final _calibrationGuide = GlobalKey();
  final _gradeGuide = GlobalKey();
  int _tempo = 100;
  int? _dragTempo; // Giá trị đang kéo, áp dụng khi thả tay.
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

  Future<void> _openCalibration() async {
    final inventory = _session.audioInputs();
    String? selected;
    final source = await showDialog<String>(
      context: context,
      builder: (context) => FutureBuilder(
        future: inventory,
        builder: (context, snapshot) => StatefulBuilder(
          builder: (context, setDialogState) {
            final choices = snapshot.data?.choices;
            final current = selected ?? snapshot.data?.selected ?? '';
            final connected = choices?.containsKey(current) ?? false;
            return AlertDialog(
              title: const Text('Hiệu chỉnh micro'),
              scrollable: true,
              content: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (choices == null)
                    Text(
                      snapshot.hasError
                          ? 'Chưa tìm được thiết bị thu. Đóng hộp này rồi mở lại.'
                          : 'Đang tìm nguồn thu…',
                    )
                  else
                    DropdownButtonFormField<String>(
                      initialValue: current,
                      isExpanded: true,
                      dropdownColor: surface,
                      borderRadius: const BorderRadius.all(Radius.circular(8)),
                      menuMaxHeight: 320,
                      decoration: const InputDecoration(labelText: 'Nguồn thu'),
                      items: [
                        for (final item in choices.entries)
                          DropdownMenuItem(
                            value: item.key,
                            child: Text(
                              item.value,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        if (!connected)
                          DropdownMenuItem(
                            value: current,
                            enabled: false,
                            child: const Text(
                              'Nguồn USB chưa kết nối',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                      ],
                      onChanged: (value) =>
                          setDialogState(() => selected = value),
                    ),
                  const SizedBox(height: 12),
                  const Text(
                    'Đặt điện thoại gần đàn để dùng Micro tích hợp. Nếu dùng card USB, cắm card vào điện thoại rồi mở lại mục này.',
                  ),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Để sau'),
                ),
                FilledButton(
                  onPressed: connected
                      ? () => Navigator.pop(context, current)
                      : null,
                  child: const Text('Bật và kiểm tra nguồn thu'),
                ),
              ],
            );
          },
        ),
      ),
    );
    if (mounted && source != null) await _session.record(audioInput: source);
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
        appBar: AppBar(
          title: const Text('Bài tập'),
          actions: [
            if (!_session.busy)
              GuideLauncher(
                name: 'practice',
                steps: [
                  (
                    target: _sectionGuide,
                    title: 'Chọn đoạn tập',
                    detail: 'Tập một câu ngắn trước. Chọn tốc độ 75% nếu bạn cần thêm thời gian đổi dây.',
                  ),
                  (
                    target: _sampleGuide,
                    title: 'Nghe mẫu',
                    detail: 'Bấm Nghe mẫu. Nốt đang phát sẽ sáng lên để bạn theo dõi trên bản tập.',
                  ),
                  if (graded) ...[
                    (
                      target: _calibrationGuide,
                      title: 'Hiệu chỉnh micro',
                      detail: 'Chọn nguồn thu, gảy thử rồi gảy theo 8 nhịp trên màn hình.',
                    ),
                    (
                      target: _gradeGuide,
                      title: 'Tập với micro',
                      detail: 'Chờ nhịp đếm rồi gảy theo nốt sáng. Kết quả chỉ rõ nốt sớm, trễ hoặc sai cao độ.',
                    ),
                  ],
                ],
              ),
          ],
        ),
        bottomNavigationBar: _transport(context, graded),
        body: SafeArea(
          top: false,
          bottom: false,
          child: Stack(
            children: [
              SingleChildScrollView(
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
                          key: _sectionGuide,
                          initialValue: _section,
                          isExpanded: true,
                          dropdownColor: surface,
                          borderRadius: const BorderRadius.all(
                            Radius.circular(8),
                          ),
                          menuMaxHeight: 320,
                          decoration: const InputDecoration(
                            labelText: 'Đoạn tập',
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
                          dropdownColor: surface,
                          borderRadius: const BorderRadius.all(
                            Radius.circular(8),
                          ),
                          menuMaxHeight: 320,
                          decoration: const InputDecoration(
                            labelText: 'Nhạc cụ',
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
                              selected: {
                                if (_tempo == 75 || _tempo == 100) _tempo,
                              },
                              emptySelectionAllowed: true,
                              showSelectedIcon: false,
                              onSelectionChanged: _session.busy
                                  ? null
                                  : (selection) {
                                      if (selection.isEmpty) return;
                                      _change(() => _tempo = selection.single);
                                    },
                            ),
                          ],
                        ),
                        _tempoSlider(),
                        const SizedBox(height: 12),
                        Text(
                          graded
                              ? 'Bấm Tập với micro để tập ngay. Nếu app báo sớm hoặc trễ nhịp, hãy Hiệu chỉnh micro.'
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
                                'Nghe nốt ${solfege(_instrument.pitches[_instrument.reference]!)}',
                              ),
                            ),
                            if (graded)
                              TextButton.icon(
                                key: _calibrationGuide,
                                onPressed: _session.busy
                                    ? null
                                    : _openCalibration,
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
                        const SizedBox(height: 4),
                        const Text(
                          'Số to là dây cần gảy (1 là dây trầm nhất). Vạch dài là số phách.',
                        ),
                        const SizedBox(height: 10),
                        SegmentedButton<bool>(
                          showSelectedIcon: false,
                          segments: const [
                            ButtonSegment(
                              value: true,
                              label: Text('Khuông nhạc'),
                            ),
                            ButtonSegment(value: false, label: Text('Ô nốt')),
                          ],
                          selected: {_staff},
                          onSelectionChanged: (value) =>
                              setState(() => _staff = value.first),
                        ),
                        const SizedBox(height: 10),
                        LayoutBuilder(
                          builder: (context, space) => _staff
                              ? _staffSheet(space.maxWidth, active?.id)
                              // Ô nốt: 2/4 hai ô một hàng.
                              : Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: [
                                    for (
                                      var bar = _exercise.firstBar;
                                      bar <= _exercise.lastBar;
                                      bar++
                                    )
                                      SizedBox(
                                        width: _song.beatsPerBar > 2
                                            ? space.maxWidth
                                            : (space.maxWidth - 8) / 2,
                                        child: _bar(bar, active?.id),
                                      ),
                                  ],
                                ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              // Nghe mẫu chạy trên bản tập; mặt đàn dùng khi tập với micro.
              if (mode == PracticeMode.grading && elapsed != null)
                Positioned.fill(
                  child: StringBoard(
                    exercise: _exercise,
                    instrument: _instrument,
                    elapsed: elapsed,
                    title: _song.title,
                    score: _session.score,
                  ),
                ),
            ],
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
      PracticeMode.openingMic =>
        'Đang mở nguồn thu. Cấp quyền micro nếu điện thoại hỏi.',
      PracticeMode.checking =>
        _session.message.isNotEmpty
            ? _session.message
            : _session.heardPluck
            ? 'Đã nhận tiếng đàn. Bạn có thể bắt đầu hiệu chỉnh.'
            : 'Gảy thử một dây. Chờ app báo đã nhận tiếng đàn.',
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
                if (_session.inputLabel case final String input
                    when mode != PracticeMode.sample)
                  Text(
                    'Nguồn thu · $input',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall,
                  ),
                if (status.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Semantics(liveRegion: true, child: Text(status)),
                  ),
                if (mode == PracticeMode.checking ||
                    mode == PracticeMode.calibrating)
                  LinearProgressIndicator(
                    value: (_session.level * 8).clamp(0, 1).toDouble(),
                    semanticsLabel: 'Mức tín hiệu micro',
                  ),
                if (mode == PracticeMode.calibrating)
                  Wrap(
                    spacing: 5,
                    runSpacing: 5,
                    children: [
                      for (var beat = 0; beat < 8; beat++)
                        Semantics(
                          selected:
                              elapsed != null &&
                              elapsed >= 0 &&
                              elapsed.floor() == beat,
                          child: Container(
                            constraints: const BoxConstraints(
                              minWidth: 27,
                              minHeight: 27,
                            ),
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color:
                                  elapsed != null &&
                                      elapsed >= 0 &&
                                      elapsed.floor() == beat
                                  ? theme.colorScheme.primaryContainer
                                  : theme.colorScheme.surfaceContainer,
                              shape: BoxShape.circle,
                            ),
                            child: Text(
                              '${beat + 1}',
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ),
                    ],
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
                        key: _sampleGuide,
                        onPressed: () {
                          _reference = false;
                          _session.play(
                            sampleTones(_exercise, _instrument),
                            _exercise.duration,
                          );
                        },
                        icon: const Icon(Icons.headphones),
                        label: const Text('Nghe mẫu'),
                      ),
                      if (graded)
                        FilledButton.icon(
                          key: _gradeGuide,
                          onPressed: () => _session.record(
                            attempt: widget.store.newAttempt(
                              _song,
                              _section,
                              _instrument,
                              _tempo,
                              _exercise,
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
                      if (_session.needsCalibration)
                        TextButton(
                          onPressed: _openCalibration,
                          child: const Text('Hiệu chỉnh micro'),
                        ),
                    ] else if (mode != PracticeMode.closing) ...[
                      if (mode == PracticeMode.checking)
                        FilledButton(
                          onPressed: _session.heardPluck
                              ? _session.startCalibration
                              : null,
                          child: const Text('Hiệu chỉnh 8 nhịp'),
                        ),
                      OutlinedButton.icon(
                        onPressed: () => _session.stop('Đã dừng.'),
                        icon: const Icon(Icons.stop),
                        label: Text(
                          mode == PracticeMode.checking ||
                                  mode == PracticeMode.calibrating
                              ? 'Tắt micro'
                              : 'Dừng',
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _tempoSlider() {
    final tempo = _dragTempo ?? _tempo;
    final bpm = (_song.bpm * tempo / 100).round();
    void set(int value) => _change(() {
      _tempo = value.clamp(minTempo, maxTempo);
      _dragTempo = null;
    });
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            IconButton(
              onPressed: _session.busy || tempo <= minTempo
                  ? null
                  : () => set(tempo - 5),
              icon: const Icon(Icons.remove, semanticLabel: 'Chậm hơn'),
            ),
            Expanded(
              // Node riêng: thiếu thì Flutter lỗi semantics khi mở hộp thoại.
              child: Semantics(
                container: true,
                child: Slider(
                  value: tempo.toDouble(),
                  min: minTempo.toDouble(),
                  max: maxTempo.toDouble(),
                  divisions: (maxTempo - minTempo) ~/ 5,
                  semanticFormatterCallback: (value) =>
                      '${(_song.bpm * value / 100).round()} BPM',
                  onChanged: _session.busy
                      ? null
                      : (value) => setState(() => _dragTempo = value.round()),
                  onChangeEnd: (value) => set(value.round()),
                ),
              ),
            ),
            IconButton(
              onPressed: _session.busy || tempo >= maxTempo
                  ? null
                  : () => set(tempo + 5),
              icon: const Icon(Icons.add, semanticLabel: 'Nhanh hơn'),
            ),
          ],
        ),
        Center(child: Text('$bpm BPM ($tempo%)')),
      ],
    );
  }

  Widget _staffSheet(double width, String? active) {
    const lead = clefWidth + timeWidth;
    final perLine = ((width - lead) / (_song.beatsPerBar * 38)).floor().clamp(
      1,
      6,
    );
    final barWidth = (width - lead) / perLine;
    return Column(
      children: [
        for (
          var start = _exercise.firstBar;
          start <= _exercise.lastBar;
          start += perLine
        )
          Row(
            children: [
              for (
                var bar = start;
                bar < start + perLine && bar <= _exercise.lastBar;
                bar++
              )
                // Ô đầu dòng rộng thêm phần khóa nhạc.
                SizedBox(
                  width:
                      barWidth +
                      (bar == start ? clefWidth : 0) +
                      (bar == _exercise.firstBar ? timeWidth : 0),
                  child: StaffBar(
                    key: _barKeys[bar],
                    number: bar,
                    song: _song,
                    exercise: _exercise,
                    instrument: _instrument,
                    active: active,
                    score: _session.score,
                    clef: bar == start,
                  ),
                ),
            ],
          ),
      ],
    );
  }

  Widget _bar(int bar, String? active) {
    final colors = Theme.of(context).colorScheme;
    final events = _exercise.events.where((event) => event.note.bar == bar);
    final current = events.any((event) => event.note.id == active);
    return AnimatedContainer(
      key: _barKeys[bar],
      duration: const Duration(milliseconds: 180),
      padding: const EdgeInsets.fromLTRB(8, 6, 8, 10),
      decoration: BoxDecoration(
        color: current ? colors.primaryContainer : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: current ? colors.primary : colors.outlineVariant,
          width: 1.5,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Text(
              'Ô nhịp $bar',
              style: TextStyle(color: colors.onSurfaceVariant, fontSize: 12),
            ),
          ),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final event in events)
                _note(event.note, event.note.id == active),
            ],
          ),
        ],
      ),
    );
  }

  String _noteName(Note note) {
    final hz = _instrument.pitches[(note.symbol, note.octave)];
    return hz == null ? '' : solfege(hz);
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
        : noteColor(_noteName(note));
    final ink = active
        ? colors.onPrimary
        : feedback != null && !correct
        ? colors.onErrorContainer
        : colors.onSurface;
    final duration = note.length == note.length.toInt()
        ? '${note.length.toInt()}'
        : '${note.length}'.replaceAll('.', ',');
    final hz = _instrument.pitches[(note.symbol, note.octave)];
    final mark = bookMarks[note.id];
    final name = hz == null ? 'Nghỉ' : solfege(hz);
    final number = hz == null ? '–' : '${stringNumber(_instrument, hz)}';
    final (big, noteLabel) = switch (mark?.technique) {
      Technique.hold => ('~', 'Ngân'),
      Technique.sweep => ('↓', 'Vuốt á'),
      Technique.double => (
        '$number+${stringNumber(_instrument, hz! / 2)}',
        name,
      ),
      Technique.press => (number, '$name (nhấn)'),
      null => (number, name),
    };
    final rhythm = feedback?.rhythm;
    final pitch = feedback?.pitch;
    final motion = MediaQuery.disableAnimationsOf(context)
        ? Duration.zero
        : const Duration(milliseconds: 180);
    return Semantics(
      selected: active,
      child: AnimatedScale(
        scale: active ? 1.14 : 1,
        duration: motion,
        curve: Curves.easeOutBack,
        child: AnimatedContainer(
          duration: motion,
          constraints: const BoxConstraints(minWidth: 62),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: active ? color : colors.outlineVariant),
            boxShadow: [
              if (active)
                const BoxShadow(
                  color: Color(0xcca8c9a0),
                  blurRadius: 14,
                  spreadRadius: 2,
                ),
            ],
          ),
          child: DefaultTextStyle.merge(
            style: TextStyle(color: ink),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  big,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  noteLabel,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                if (mark?.finger != null) Text('Ngón ${mark!.finger}'),
                if (rhythm == null)
                  // Vạch dài theo số phách.
                  Semantics(
                    label: '$duration phách',
                    child: Container(
                      margin: const EdgeInsets.only(top: 4),
                      width: 18.0 * note.length,
                      height: 5,
                      decoration: BoxDecoration(
                        color: ink,
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                  )
                else
                  Text(switch (rhythm) {
                    Rhythm.early || Rhythm.late =>
                      '${rhythm.label} ${feedback!.timingMs!.abs().round()} ms',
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
      ),
    );
  }
}
