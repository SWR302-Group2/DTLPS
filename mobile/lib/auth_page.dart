import 'package:material_ui/material_ui.dart';

class AuthPage extends StatefulWidget {
  const AuthPage({super.key});

  @override
  State<AuthPage> createState() => _AuthPageState();
}

class _AuthPageState extends State<AuthPage> {
  final _form = GlobalKey<FormState>();
  bool _register = false;
  bool _submitted = false;

  void _submit() {
    if (!_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() => _submitted = true);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final title = _register ? 'Đăng ký' : 'Đăng nhập';
    return Scaffold(
      appBar: AppBar(title: const Text('DTLPS')),
      body: SafeArea(
        child: Center(
          child: SizedBox(
            width: 480,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
              children: [
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: theme.colorScheme.onPrimaryContainer,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Image.asset(
                    'assets/instrument.webp',
                    height: 138,
                    fit: BoxFit.contain,
                    excludeFromSemantics: true,
                  ),
                ),
                const SizedBox(height: 22),
                Semantics(
                  header: true,
                  child: Text(title, style: theme.textTheme.headlineMedium),
                ),
                const SizedBox(height: 6),
                Text(
                  _register
                      ? 'Nhập email để nhận liên kết tạo tài khoản.'
                      : 'Nhập email để nhận liên kết đăng nhập.',
                ),
                const SizedBox(height: 16),
                Semantics(
                  liveRegion: true,
                  child: ColoredBox(
                    color: theme.colorScheme.primaryContainer,
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Text(
                        _submitted
                            ? 'Email hợp lệ. Bản xem trước chưa gửi liên kết.'
                            : 'Bản xem trước. Dùng email mẫu để thử.',
                        style: TextStyle(
                          color: theme.colorScheme.onPrimaryContainer,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Form(
                  key: _form,
                  child: TextFormField(
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.done,
                    maxLength: 254,
                    decoration: const InputDecoration(
                      labelText: 'Email',
                      hintText: 'ban@example.com',
                      border: OutlineInputBorder(),
                      counterText: '',
                    ),
                    validator: (value) {
                      final email = value?.trim() ?? '';
                      if (email.isEmpty) return 'Nhập email.';
                      return RegExp(r'^[^\s@]+@[^\s@]+$').hasMatch(email)
                          ? null
                          : 'Nhập email hợp lệ.';
                    },
                    onFieldSubmitted: (_) => _submit(),
                    onChanged: (_) {
                      if (_submitted) setState(() => _submitted = false);
                    },
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: _submit,
                  icon: const Icon(Icons.mail_outline),
                  label: Text(
                    _register
                        ? 'Gửi liên kết đăng ký'
                        : 'Gửi liên kết đăng nhập',
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(_register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'),
                    TextButton(
                      onPressed: () {
                        _form.currentState!.reset();
                        setState(() {
                          _register = !_register;
                          _submitted = false;
                        });
                      },
                      child: Text(_register ? 'Đăng nhập' : 'Đăng ký'),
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
}
