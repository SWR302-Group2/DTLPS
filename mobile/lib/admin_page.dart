import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'widgets.dart';

const _api = String.fromEnvironment('LUYEN_TRANH_API_URL');

class AdminPage extends StatefulWidget {
  const AdminPage({super.key, this.api = _api, this.client});

  final String api;
  final http.Client? client;

  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  late final _client = widget.client ?? http.Client();
  final _form = GlobalKey<FormState>();
  final _fields = {
    for (final name in ['token', 'title', 'code', 'source', 'bpm', 'chart'])
      name: TextEditingController(text: name == 'bpm' ? '72' : ''),
  };
  int _beats = 2;
  bool _connected = false, _busy = false, _failed = false;
  String _message = '';

  @override
  void dispose() {
    for (final field in _fields.values) {
      field.dispose();
    }
    if (widget.client == null) _client.close();
    super.dispose();
  }

  String _value(String name) => _fields[name]!.text.trim();

  Future<void> _send(String path, [Map<String, Object>? body]) async {
    final url = Uri.parse(
      '${widget.api.replaceFirst(RegExp(r'/+$'), '')}/api/catalog/$path',
    );
    final headers = {'Authorization': 'Bearer ${_value('token')}'};
    final request = body == null
        ? _client.get(url, headers: headers)
        : _client.post(
            url,
            headers: {...headers, 'Content-Type': 'application/json'},
            body: jsonEncode(body),
          );
    final response = await request.timeout(const Duration(seconds: 8));
    if (response.statusCode == 401) {
      throw const _Problem('Token đã hết hạn hoặc chưa đúng.');
    }
    if (response.statusCode == 403) {
      throw const _Problem('Tài khoản này chưa được cấp quyền quản trị.');
    }
    if (response.statusCode >= 300) {
      Object? detail;
      try {
        detail = (jsonDecode(utf8.decode(response.bodyBytes)) as Map)['detail'];
      } catch (_) {
        detail = null;
      }
      throw _Problem(
        detail is String
            ? detail
            : 'Chưa lưu được. Kiểm tra thông tin và thử lại.',
      );
    }
  }

  Future<void> _run(Future<void> Function() action) async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _message = '';
    });
    try {
      await action();
      _failed = false;
    } on _Problem catch (problem) {
      _failed = true;
      _message = problem.message;
    } catch (_) {
      _failed = true;
      _message = 'Chưa kết nối được API. Giữ nội dung và thử lại.';
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _connect() => _run(() async {
    await _send('admin');
    _connected = true;
  });

  Future<void> _publish() => _run(() async {
    final title = _value('title');
    await _send('songs', {
      'title': title,
      'code': _value('code'),
      'source': _value('source'),
      'bpm': int.parse(_value('bpm')),
      'beatsPerBar': _beats,
      'chart': _serverChart(_fields['chart']!.text),
    });
    for (final name in ['title', 'code', 'source', 'chart']) {
      _fields[name]!.clear();
    }
    _message = 'Đã xuất bản $title.';
  });

  Widget _input(
    String name,
    String label, {
    int max = 200,
    int lines = 1,
    String? help,
    String? Function(String)? check,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextFormField(
      key: ValueKey(name),
      controller: _fields[name],
      maxLength: max,
      maxLines: lines,
      obscureText: name == 'token',
      autocorrect: false,
      decoration: InputDecoration(
        labelText: label,
        helperText: help,
        helperMaxLines: 4,
        counterText: '',
        border: const OutlineInputBorder(),
      ),
      validator: (value) {
        final text = (value ?? '').trim();
        return text.isEmpty ? 'Cần nhập mục này.' : check?.call(text);
      },
    ),
  );

  List<Widget> _login() => [
    _input('token', 'Access token quản trị', max: 8192),
    FilledButton(
      onPressed: _busy ? null : _connect,
      child: Text(_busy ? 'Đang kiểm tra…' : 'Mở quyền quản trị'),
    ),
  ];

  List<Widget> _editor() => [
    Text('Thêm bài tập', style: serif(20)),
    const SizedBox(height: 12),
    _input('title', 'Tên bài', max: 120),
    _input(
      'code',
      'Mã bài',
      max: 80,
      help: 'Chữ thường không dấu, số và dấu gạch ngang. Ví dụ goi-day-ho.',
      check: (text) => RegExp(r'^[a-z0-9]+(-[a-z0-9]+)*$').hasMatch(text)
          ? null
          : 'Mã bài chưa đúng dạng.',
    ),
    _input('source', 'Nguồn bài'),
    _input(
      'bpm',
      'Tốc độ gốc (BPM)',
      max: 3,
      check: (text) {
        final bpm = int.tryParse(text);
        return bpm != null && bpm >= 40 && bpm <= 180
            ? null
            : 'Nhập số từ 40 đến 180.';
      },
    ),
    SegmentedButton<int>(
      segments: const [
        ButtonSegment(value: 2, label: Text('Nhịp 2/4')),
        ButtonSegment(value: 4, label: Text('Nhịp 4/4')),
      ],
      selected: {_beats},
      onSelectionChanged: (value) => setState(() => _beats = value.first),
    ),
    const SizedBox(height: 12),
    _input(
      'chart',
      'Bản tập',
      max: 3000,
      lines: 6,
      help: 'Mỗi dòng là một ô nhịp: Sol, La, Đô, Rê, Mi hoặc Nghỉ. Sol/0.5 là nửa phách, Sol+ hoặc Sol- để đổi quãng.',
    ),
    FilledButton(
      onPressed: _busy ? null : _publish,
      child: Text(_busy ? 'Đang xuất bản…' : 'Xuất bản bài tập'),
    ),
    TextButton(
      onPressed: _busy
          ? null
          : () => setState(() {
              _connected = false;
              _message = '';
              _fields['token']!.clear();
            }),
      child: const Text('Thoát quản trị'),
    ),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Quản trị thư viện')),
    body: SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          if (widget.api.isEmpty)
            const Text('Cấu hình địa chỉ API để mở trang quản trị.')
          else
            Panel(
              child: Form(
                key: _form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: _connected ? _editor() : _login(),
                ),
              ),
            ),
          if (_message.isNotEmpty)
            Semantics(
              liveRegion: true,
              child: Text(
                _message,
                style: TextStyle(color: _failed ? warning : success),
              ),
            ),
        ],
      ),
    ),
  );
}

// API đọc bản tập theo tên cổ truyền.
const _serverNames = {
  'Sol': 'Hò',
  'La': 'Xự',
  'Đô': 'Xang',
  'Rê': 'Xê',
  'Mi': 'Cống',
};

String _serverChart(String chart) => chart.replaceAllMapped(
  RegExp(r'(^|\s)(Sol|La|Đô|Rê|Mi)(?=$|[\s/+-])', multiLine: true),
  (match) => '${match[1]}${_serverNames[match[2]]}',
);

class _Problem implements Exception {
  const _Problem(this.message);

  final String message;
}
