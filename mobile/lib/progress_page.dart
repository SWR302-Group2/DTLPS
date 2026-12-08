import 'package:material_ui/material_ui.dart';

import 'practice/progress.dart';
import 'widgets.dart';

class ProgressPage extends StatefulWidget {
  const ProgressPage({super.key, required this.store, required this.onChoose});

  final ProgressStore store;
  final VoidCallback onChoose;

  @override
  State<ProgressPage> createState() => _ProgressPageState();
}

class _ProgressPageState extends State<ProgressPage> {
  late Future<List<Attempt>> _attempts = widget.store.history();

  String _when(BuildContext context, DateTime at) {
    final format = MaterialLocalizations.of(context);
    return '${format.formatShortDate(at)} ${format.formatTimeOfDay(TimeOfDay.fromDateTime(at))}';
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Attempt>>(
    future: _attempts,
    builder: (context, snapshot) {
      final history = snapshot.data;
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
        children: [
          const PageIntro(
            icon: Icons.insights_outlined,
            eyebrow: 'TIẾN ĐỘ',
            title: 'Tiến độ luyện tập',
            text: 'Kết quả các lượt tập đã lưu trên thiết bị này.',
          ),
          if (snapshot.hasError) ...[
            const Text('Chưa đọc được lịch sử luyện tập.'),
            TextButton(
              onPressed: () =>
                  setState(() => _attempts = widget.store.history()),
              child: const Text('Thử lại'),
            ),
          ] else if (history == null)
            const Center(
              child: CircularProgressIndicator(
                semanticsLabel: 'Đang đọc tiến độ',
              ),
            )
          else ...[
            _stat(
              Icons.music_note_outlined,
              'Bài đã luyện',
              '${history.map((attempt) => attempt.title).toSet().length}',
            ),
            _stat(Icons.timer_outlined, 'Lượt hoàn thành', '${history.length}'),
            _stat(
              Icons.calendar_today_outlined,
              'Lần luyện gần nhất',
              history.isEmpty ? '—' : _when(context, history.first.at),
            ),
            Panel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const PanelHeading(
                    icon: Icons.history,
                    title: 'Lịch sử luyện',
                  ),
                  if (history.isEmpty) ...[
                    const SizedBox(height: 18),
                    const Icon(Icons.graphic_eq, size: 36, color: jade),
                    const SizedBox(height: 8),
                    Text(
                      'Chưa có lượt luyện',
                      textAlign: TextAlign.center,
                      style: serif(20),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Chọn bài và hoàn thành một lượt Tập với micro để xem kết quả ở đây.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: muted),
                    ),
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: widget.onChoose,
                      child: const Text('Chọn bài tập'),
                    ),
                  ],
                  for (final attempt in history) ...[
                    const Divider(height: 24),
                    Text(
                      attempt.title,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    Text(
                      '${attempt.section} · ${attempt.instrument} · ${attempt.tempo}%\n${_when(context, attempt.at)}',
                      style: const TextStyle(color: muted, fontSize: 13),
                    ),
                    const SizedBox(height: 8),
                    _score('Nhịp', attempt.rhythm),
                    _score('Cao độ', attempt.pitch),
                  ],
                ],
              ),
            ),
          ],
        ],
      );
    },
  );

  Widget _stat(IconData icon, String label, String value) => Panel(
    child: Row(
      children: [
        CircleAvatar(
          backgroundColor: mint,
          child: Icon(icon, size: 19, color: jade),
        ),
        const SizedBox(width: 12),
        Expanded(child: Text(label)),
        const SizedBox(width: 8),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.end,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
        ),
      ],
    ),
  );

  Widget _score(String label, int percent) => Padding(
    padding: const EdgeInsets.only(bottom: 4),
    child: Row(
      children: [
        SizedBox(width: 110, child: Text('$label $percent%')),
        Expanded(
          child: ExcludeSemantics(
            child: LinearProgressIndicator(
              value: percent / 100,
              minHeight: 8,
              borderRadius: BorderRadius.circular(8),
              backgroundColor: mint,
              color: success,
            ),
          ),
        ),
      ],
    ),
  );
}
