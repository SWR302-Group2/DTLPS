import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'account_session.dart';
import 'practice/progress.dart';
import 'widgets.dart';

class ProgressPage extends StatefulWidget {
  const ProgressPage({
    super.key,
    required this.store,
    required this.onChoose,
    required this.account,
  });

  final ProgressStore store;
  final VoidCallback onChoose;
  final AccountSession account;

  @override
  State<ProgressPage> createState() => _ProgressPageState();
}

class _ProgressPageState extends State<ProgressPage> {
  late Future<List<Attempt>> _attempts = widget.store.history();
  static const _api = String.fromEnvironment('LUYEN_TRANH_API_URL');
  bool _coaching = false;
  String? _advice;
  String? _coachingError;

  Future<void> _requestCoaching(Map<String, int> result) async {
    final token = widget.account.accessToken;
    if (token == null) return;
    setState(() {
      _coaching = true;
      _advice = null;
      _coachingError = null;
    });
    try {
      final response = await http
          .post(
            Uri.parse('${_api.replaceFirst(RegExp(r'/+$'), '')}/api/coaching'),
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json',
            },
            body: jsonEncode(result),
          )
          .timeout(const Duration(seconds: 25));
      final body = jsonDecode(utf8.decode(response.bodyBytes));
      if (!mounted) return;
      setState(() {
        if (body case {'advice': String advice}
            when response.statusCode == 200) {
          _advice = advice;
        } else {
          _coachingError = body is Map && body['detail'] is String
              ? body['detail'] as String
              : 'Chưa nhận được lời khuyên. Hãy thử lại.';
        }
      });
    } catch (_) {
      if (mounted) {
        setState(() => _coachingError = 'Chưa kết nối được trợ giảng.');
      }
    } finally {
      if (mounted) setState(() => _coaching = false);
    }
  }

  String _when(BuildContext context, DateTime at) {
    final format = MaterialLocalizations.of(context);
    return '${format.formatShortDate(at)} ${format.formatTimeOfDay(TimeOfDay.fromDateTime(at))}';
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Attempt>>(
    future: _attempts,
    builder: (context, snapshot) {
      final history = snapshot.data;
      final latest = history?.firstOrNull;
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
            if (latest != null)
              Panel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const PanelHeading(
                      icon: Icons.route_outlined,
                      title: 'Lộ trình luyện tập',
                    ),
                    Text(
                      latest.rhythm == 100 && latest.pitch == 100
                          ? 'Đã đúng nhịp và cao độ ở ${latest.title}. Thử tập cả bài ở tốc độ gốc.'
                          : 'Tập lại ${latest.section} của ${latest.title} ở 75% tốc độ. ${latest.rhythm <= latest.pitch ? 'Ưu tiên gảy đúng phách.' : 'Kiểm tra dây và ưu tiên đúng cao độ.'}',
                    ),
                    TextButton(
                      onPressed: widget.onChoose,
                      child: const Text('Mở thư viện'),
                    ),
                    if (_api.isNotEmpty && latest.coaching != null) ...[
                      const Text(
                        'Gửi số liệu lượt gần nhất để nhận lời khuyên AI.',
                      ),
                      OutlinedButton(
                        onPressed:
                            _coaching || widget.account.accessToken == null
                            ? null
                            : () => _requestCoaching(latest.coaching!),
                        child: Text(
                          _coaching ? 'Đang phân tích…' : 'Xin lời khuyên AI',
                        ),
                      ),
                      if (_advice != null || _coachingError != null)
                        Semantics(
                          liveRegion: true,
                          child: Text(_advice ?? _coachingError!),
                        ),
                    ],
                  ],
                ),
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
