import 'package:gotrue/gotrue.dart';
import 'package:material_ui/material_ui.dart';

import 'account_session.dart';
import 'widgets.dart';

class AccountPage extends StatefulWidget {
  const AccountPage({super.key, required this.account});

  final AccountSession account;

  @override
  State<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends State<AccountPage> {
  final _profileForm = GlobalKey<FormState>();
  final _passwordForm = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _bio = TextEditingController();
  final _current = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  final _visiblePasswords = <TextEditingController>{};
  bool _busy = false;
  ({bool password, bool error, String message})? _feedback;

  @override
  void initState() {
    super.initState();
    final metadata = widget.account.user?.userMetadata;
    if (metadata?['display_name'] case final String name) _name.text = name;
    if (metadata?['bio'] case final String bio) _bio.text = bio;
  }

  @override
  void dispose() {
    _name.dispose();
    _bio.dispose();
    _current.dispose();
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _save({required bool password}) async {
    final form = password ? _passwordForm : _profileForm;
    if (_busy || !form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _feedback = null;
    });
    try {
      if (password) {
        await widget.account.changePassword(_current.text, _password.text);
        if (mounted) {
          _current.clear();
          _password.clear();
          _confirmation.clear();
          _visiblePasswords.clear();
        }
      } else {
        await widget.account.updateProfile(_name.text.trim(), _bio.text.trim());
      }
      if (mounted) {
        setState(() {
          _feedback = (
            password: password,
            error: false,
            message: password ? 'Đã đổi mật khẩu.' : 'Đã lưu trang cá nhân.',
          );
        });
      }
    } catch (error) {
      if (mounted) {
        final message = switch (error) {
          AuthSessionMissingException() =>
            'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
          AuthRetryableFetchException() =>
            'Không kết nối được với máy chủ. Hãy thử lại.',
          AuthException(code: 'current_password_invalid') =>
            'Mật khẩu hiện tại chưa đúng.',
          AuthException(code: 'weak_password') =>
            'Mật khẩu mới quá yếu. Hãy chọn mật khẩu khác.',
          AuthException(code: 'same_password') =>
            'Hãy dùng mật khẩu mới khác mật khẩu hiện tại.',
          _ =>
            password
                ? 'Chưa đổi được mật khẩu. Hãy thử lại.'
                : 'Chưa lưu được trang cá nhân. Hãy thử lại.',
        };
        setState(() {
          _feedback = (password: password, error: true, message: message);
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signOut() async {
    setState(() => _busy = true);
    try {
      await widget.account.signOut();
    } catch (_) {
      if (mounted && widget.account.user != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Chưa đăng xuất được. Hãy thử lại.')),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _passwordField(TextEditingController controller, String label) {
    final visible = _visiblePasswords.contains(controller);
    final last = controller == _confirmation;
    return TextFormField(
      controller: controller,
      readOnly: _busy,
      obscureText: !visible,
      autocorrect: false,
      enableSuggestions: false,
      autofillHints: controller == _current
          ? const [AutofillHints.password]
          : const [AutofillHints.newPassword],
      textInputAction: last ? TextInputAction.done : TextInputAction.next,
      onFieldSubmitted: last ? (_) => _save(password: true) : null,
      decoration: InputDecoration(
        labelText: label,
        errorMaxLines: 2,
        suffixIcon: IconButton(
          tooltip: '${visible ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}',
          icon: Icon(
            visible ? Icons.visibility_off_outlined : Icons.visibility_outlined,
          ),
          onPressed: () => setState(() {
            if (visible) {
              _visiblePasswords.remove(controller);
            } else {
              _visiblePasswords.add(controller);
            }
          }),
        ),
      ),
      validator: (value) {
        final text = value ?? '';
        if (text.isEmpty) return 'Nhập ${label.toLowerCase()}.';
        if (last && text != _password.text) {
          return 'Mật khẩu nhập lại chưa khớp.';
        }
        if (controller == _password && text.characters.length < 8) {
          return 'Mật khẩu cần ít nhất 8 ký tự.';
        }
        return null;
      },
    );
  }

  Widget? _noticeFor({required bool password}) {
    final feedback = _feedback;
    if (feedback == null || feedback.password != password) return null;
    return Semantics(
      liveRegion: true,
      child: Text(
        feedback.message,
        style: TextStyle(
          color: feedback.error
              ? Theme.of(context).colorScheme.error
              : jadeDeep,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Cài đặt tài khoản')),
    body: SafeArea(
      top: false,
      child: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Panel(
                  child: Form(
                    key: _profileForm,
                    child: Column(
                      spacing: 12,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Semantics(
                          header: true,
                          child: Text('Trang cá nhân', style: serif(22)),
                        ),
                        const Text('Email đăng nhập'),
                        SelectableText(widget.account.user?.email ?? ''),
                        TextFormField(
                          controller: _name,
                          readOnly: _busy,
                          maxLength: 80,
                          textInputAction: TextInputAction.next,
                          textCapitalization: TextCapitalization.words,
                          autofillHints: const [AutofillHints.nickname],
                          decoration: const InputDecoration(
                            labelText: 'Tên người dùng',
                            counterText: '',
                          ),
                          validator: (value) => (value ?? '').trim().isEmpty
                              ? 'Nhập tên người dùng.'
                              : null,
                        ),
                        TextFormField(
                          controller: _bio,
                          readOnly: _busy,
                          maxLength: 160,
                          minLines: 2,
                          maxLines: 4,
                          decoration: const InputDecoration(
                            labelText: 'Giới thiệu bản thân',
                          ),
                        ),
                        ?_noticeFor(password: false),
                        FilledButton(
                          onPressed: _busy
                              ? null
                              : () => _save(password: false),
                          child: const Text('Lưu trang cá nhân'),
                        ),
                      ],
                    ),
                  ),
                ),
                Panel(
                  child: Form(
                    key: _passwordForm,
                    child: Column(
                      spacing: 12,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Semantics(
                          header: true,
                          child: Text('Đổi mật khẩu', style: serif(22)),
                        ),
                        _passwordField(_current, 'Mật khẩu hiện tại'),
                        _passwordField(_password, 'Mật khẩu mới'),
                        _passwordField(_confirmation, 'Nhập lại mật khẩu mới'),
                        ?_noticeFor(password: true),
                        OutlinedButton(
                          onPressed: _busy ? null : () => _save(password: true),
                          child: const Text('Lưu mật khẩu'),
                        ),
                      ],
                    ),
                  ),
                ),
                TextButton.icon(
                  onPressed: _busy ? null : _signOut,
                  icon: const Icon(Icons.logout),
                  label: const Text('Đăng xuất'),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
