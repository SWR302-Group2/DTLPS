import 'dart:convert';

import 'package:luyen_tranh_mobile/account_session.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gotrue/gotrue.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

Future<AccountSession> testAccount({required bool signedIn}) async {
  FlutterSecureStorage.setMockInitialValues({});
  final expires = DateTime.now().millisecondsSinceEpoch ~/ 1000 + 3600;
  final claims = base64Url.encode(utf8.encode(jsonEncode({'exp': expires})));
  final metadata = <String, Object>{};
  final user = <String, Object>{
    'id': 'be16220a-21c1-4ca6-b7a9-c6e70e9e47d7',
    'aud': 'authenticated',
    'email': 'ban@example.com',
    'app_metadata': <String, Object>{},
    'user_metadata': metadata,
    'created_at': '2026-12-08T00:00:00Z',
  };
  String? password = signedIn ? 'LuyenTranh-test-original' : null;
  final account = AccountSession(
    GoTrueClient(
      url: 'https://auth.test',
      flowType: AuthFlowType.implicit,
      autoRefreshToken: false,
      httpClient: MockClient((request) async {
        if (request.url.path == '/recover') return http.Response('{}', 200);
        if (request.url.path == '/logout') return http.Response('', 204);
        if (request.url.path == '/signup' ||
            (request.url.path == '/user' && request.method == 'PUT')) {
          final data = jsonDecode(request.body) as Map<String, dynamic>;
          if (data['current_password'] != null &&
              data['current_password'] != password) {
            return http.Response(
              '{"msg":"Invalid current password","error_code":"current_password_invalid"}',
              400,
            );
          }
          if (data['data'] case final Map<String, dynamic> updated) {
            metadata.addAll(updated.cast<String, Object>());
          }
          if (data['password'] case final String updated) password = updated;
          return http.Response(
            jsonEncode(user),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if ((request.url.path == '/verify' &&
                jsonDecode(request.body)['token'] == '123456') ||
            (request.url.path == '/token' &&
                password != null &&
                jsonDecode(request.body)['password'] == password)) {
          return http.Response(
            jsonEncode({
              'access_token': 'e30.$claims.test',
              'refresh_token': 'test-refresh',
              'token_type': 'bearer',
              'expires_in': 3600,
              'user': user,
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('{"msg":"Invalid code"}', 403);
      }),
    ),
  );
  addTearDown(account.dispose);
  if (signedIn) await account.verifyCode('ban@example.com', '123456');
  return account;
}
