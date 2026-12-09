import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:gotrue/gotrue.dart';
import 'package:http/http.dart' as http;

class AccountSession extends ChangeNotifier {
  AccountSession(
    this._client, {
    this._storageKey = 'luyen-tranh.auth.session',
  }) {
    _changes = _client?.onAuthStateChange.listen((state) {
      if (state.event == AuthChangeEvent.signedOut) {
        _verified = null;
        _remember(null);
        notifyListeners();
      } else if (state.event == AuthChangeEvent.tokenRefreshed &&
          _verified != null &&
          state.session?.user.id == _verified!.id) {
        _remember(state.session);
      }
    }, onError: (Object _, StackTrace _) {});
  }

  factory AccountSession.fromEnvironment() {
    const url = String.fromEnvironment('LUYEN_TRANH_AUTH_URL');
    const key = String.fromEnvironment('LUYEN_TRANH_AUTH_PUBLIC_KEY');
    return AccountSession(
      url.isEmpty
          ? null
          : GoTrueClient(
              url: url,
              headers: {if (key.isNotEmpty) 'apikey': key},
              flowType: AuthFlowType.implicit,
            ),
      storageKey: 'luyen-tranh.auth.session.$url',
    );
  }

  final GoTrueClient? _client;
  final String _storageKey;
  final _storage = const FlutterSecureStorage();
  StreamSubscription<AuthState>? _changes;
  Future<void> _writing = Future.value();
  User? _verified;

  bool get available => _client != null;
  User? get user =>
      _client?.currentSession?.isExpired == false ? _verified : null;
  String? get accessToken =>
      user == null ? null : _client?.currentSession?.accessToken;

  Future<void> restore() async {
    final client = _client;
    if (client == null) return;
    try {
      final stored = await _storage.read(key: _storageKey);
      if (stored == null) return;
      await client.recoverSession(stored).timeout(const Duration(seconds: 6));
      final response = await client.getUser().timeout(
        const Duration(seconds: 6),
      );
      _verified = response.user;
      if (_verified != null) {
        _remember(client.currentSession);
        unawaited(_enroll());
      }
    } catch (_) {
      _verified = null;
    }
  }

  Future<void> signIn(String email, String password) async {
    final response = await _client!.signInWithPassword(
      email: email,
      password: password,
    );
    _accept(response.session);
  }

  Future<bool> register(
    String email,
    String password,
    String displayName,
  ) async {
    final response = await _client!.signUp(
      email: email,
      password: password,
      data: {'display_name': displayName},
    );
    if (response.session == null) return false;
    _accept(response.session);
    return true;
  }

  Future<void> sendCode(String email, {required bool recovery}) async {
    if (recovery) {
      await _client!.resetPasswordForEmail(email);
    } else {
      await _client!.resend(email: email, type: OtpType.signup);
    }
  }

  Future<void> verifyCode(String email, String code) async {
    final response = await _client!.verifyOTP(
      email: email,
      token: code,
      type: OtpType.email,
    );
    _accept(response.session);
  }

  Future<void> updateProfile(String displayName, String bio) => _updateUser(
    UserAttributes(data: {'display_name': displayName, 'bio': bio}),
  );

  Future<void> changePassword(String currentPassword, String newPassword) =>
      _updateUser(
        UserAttributes(currentPassword: currentPassword, password: newPassword),
      );

  Future<void> _updateUser(UserAttributes attributes) async {
    final userId = user?.id;
    if (userId == null) throw AuthSessionMissingException();
    final client = _client!;
    final response = await client.updateUser(attributes);
    final session = client.currentSession;
    if (response.user?.id != userId ||
        session?.user.id != userId ||
        _verified?.id != userId) {
      throw AuthSessionMissingException();
    }
    _accept(session);
  }

  Future<void> resetPassword(String email, String code, String password) async {
    final client = _client!;
    await client.verifyOTP(email: email, token: code, type: OtpType.recovery);
    try {
      await client.updateUser(UserAttributes(password: password));
    } finally {
      try {
        await client.signOut();
      } catch (_) {
        // The recovery session is never promoted or saved by AccountSession.
      }
    }
  }

  void _accept(Session? session) {
    if (session == null) throw const AuthException('Missing session');
    _verified = session.user;
    _remember(session);
    unawaited(_enroll());
    notifyListeners();
  }

  Future<void> _enroll() async {
    const api = String.fromEnvironment('LUYEN_TRANH_API_URL');
    final token = accessToken;
    if (api.isEmpty || token == null) return;
    try {
      await http
          .put(
            Uri.parse(
              '${api.replaceFirst(RegExp(r'/+$'), '')}/api/catalog/account',
            ),
            headers: {'Authorization': 'Bearer $token'},
          )
          .timeout(const Duration(seconds: 5));
    } catch (_) {
      // Login still works while the application API is offline.
    }
  }

  Future<void> signOut() async {
    await _client?.signOut();
    await _writing;
  }

  void _remember(Session? session) {
    _writing = _writing.then((_) async {
      try {
        if (session == null) {
          await _storage.delete(key: _storageKey);
        } else {
          await _storage.write(
            key: _storageKey,
            value: jsonEncode(session.toJson()),
          );
        }
      } catch (_) {
        // Authenticated in memory even if the device's secure storage is unavailable.
      }
    });
  }

  @override
  void dispose() {
    unawaited(_changes?.cancel());
    _client?.dispose();
    super.dispose();
  }
}
