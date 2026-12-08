import 'dart:convert';
import 'dart:typed_data';

import 'package:dtlps_mobile/account_session.dart';
import 'package:dtlps_mobile/catalog.dart';
import 'package:dtlps_mobile/main.dart';
import 'package:dtlps_mobile/practice/audio_signal.dart';
import 'package:dtlps_mobile/practice/scoring.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:gotrue/gotrue.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'Danh mục thật dùng chung phiên bản, đoạn và cao độ của từng cấu hình đàn',
    () async {
      final catalog = await Catalog.load();
      expect(catalog.songs, hasLength(5));
      final [tranh, coTranh] = catalog.instruments;
      final song = catalog.songs.first;
      final firstPhrase = song.sections.singleWhere(
        (section) => section.code == 'cau-1',
      );
      final fullSpeed = Exercise(song, firstPhrase, tranh, 100);
      final slow = Exercise(song, firstPhrase, tranh, 75);
      expect(fullSpeed.events.length, 8);
      expect(fullSpeed.targets.length, 7);
      expect(slow.targets.first.tone.hz, 391.995);
      expect(slow.duration, greaterThan(fullSpeed.duration));
      expect(
        Exercise(song, firstPhrase, coTranh, 75).targets.first.tone.hz,
        220,
      );
      for (final song in catalog.songs) {
        expect(song.gradedInstruments, {tranh.id});
        for (final section in song.sections) {
          for (final instrument in catalog.instruments) {
            expect(
              Exercise(song, section, instrument, 100).targets,
              isNotEmpty,
            );
          }
        }
      }

      final score = Score(fullSpeed);
      final [first, second, ...] = fullSpeed.targets;
      score.add(-0.12, first.tone.hz);
      score.add(second.tone.start + 0.13, second.tone.hz! * 1.035);
      score.add(second.tone.start + 0.14, second.tone.hz);
      score.advance(fullSpeed.end + 0.01);
      expect(score.feedback[first.note.id]?.rhythm, Rhythm.early);
      expect(score.feedback[first.note.id]?.pitch, Pitch.right);
      expect(score.feedback[second.note.id]?.rhythm, Rhythm.late);
      expect(score.feedback[second.note.id]?.pitch, Pitch.sharp);
      expect(score.summarize().extras, 1);
      expect(score.summarize().missed, 5);
      expect(
        calculateOffset([for (var i = 0; i < 8; i++) 1 + i + 0.06], 1),
        60,
      );
      expect(calculateOffset([1.55, 2.9, 3.9], 1), isNull);
    },
  );

  test('PCM nhận đúng hai lần gảy và giữ cao độ khi phát mẫu', () {
    final wav = renderSample((
      tones: [
        (start: 0.25, duration: 0.2, hz: 261.626),
        (start: 0.75, duration: 0.2, hz: 349.228),
      ],
      duration: 1.1,
    ));
    expect(String.fromCharCodes(wav.take(4)), 'RIFF');
    final pcm = Uint8List((wav.length - 44) * 2);
    for (var i = 44; i < wav.length; i += 2) {
      final target = (i - 44) * 2;
      // Chuyển mẫu WAV 24 kHz sang dữ liệu micro 48 kHz cho kiểm thử.
      pcm.setRange(target, target + 2, wav, i);
      pcm.setRange(target + 2, target + 4, wav, i);
    }
    final onsets = <(double, double?)>[];
    final detector = PluckDetector();
    for (var i = 0; i < pcm.length; i += 2048) {
      detector.read(
        Uint8List.sublistView(pcm, i, (i + 2048).clamp(0, pcm.length)),
        (at, hz) => onsets.add((at, hz)),
        (_, _, _, _) {},
      );
    }
    expect(onsets, hasLength(2));
    expect(onsets[0].$1, closeTo(0.25, 0.016));
    expect(onsets[0].$2, closeTo(261.626, 2));
    expect(onsets[1].$1, closeTo(0.75, 0.016));
    expect(onsets[1].$2, closeTo(349.228, 2));
  });

  testWidgets('Màn hình 320px mở bài, đổi đoạn, tốc độ và cấu hình cổ tranh', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    SharedPreferences.setMockInitialValues({
      'dtlps.guide.library.v1': true,
      'dtlps.guide.practice.v1': true,
    });
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final account = await _account(signedIn: true);
    await tester.runAsync(() async {
      await tester.pumpWidget(DtlpsApp(account: account));
      await Catalog.load();
    });
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'goi day ho');
    await tester.pumpAndSettle();
    expect(find.text('Qua nhịp cầu'), findsNothing);
    await tester.ensureVisible(find.text('Gọi dây Hò'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Gọi dây Hò'));
    await tester.pumpAndSettle();
    expect(find.text('Tập với micro'), findsOneWidget);
    await tester.tap(find.byType(DropdownButtonFormField<Section>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Câu 2').last);
    await tester.pumpAndSettle();
    expect(find.text('Ô nhịp 5'), findsOneWidget);
    expect(find.text('Ô nhịp 1'), findsNothing);
    await tester.tap(find.text('75%'));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<SegmentedButton<int>>(find.byType(SegmentedButton<int>))
          .selected,
      {75},
    );
    await tester.tap(find.byType(DropdownButtonFormField<Instrument>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cổ tranh').last);
    await tester.pumpAndSettle();
    expect(find.text('Nghe mẫu'), findsOneWidget);
    expect(find.text('Tập với micro'), findsNothing);
    expect(tester.takeException(), isNull);
  });
  testWidgets('Xác nhận đăng ký, đặt lại và đăng nhập bằng mật khẩu', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'dtlps.guide.library.v1': true,
      'dtlps.guide.practice.v1': true,
    });
    final account = await _account(signedIn: false);
    await tester.runAsync(() async {
      await tester.pumpWidget(DtlpsApp(account: account));
      await Catalog.load();
    });
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bắt đầu luyện'));
    await tester.pumpAndSettle();
    final signIn = find.widgetWithText(FilledButton, 'Đăng nhập');
    expect(signIn, findsOneWidget);
    expect(find.text('Tập với micro'), findsNothing);
    final email = find.widgetWithText(TextFormField, 'Email');
    final password = find.widgetWithText(TextFormField, 'Mật khẩu DTLPS');
    await tester.enterText(email, 'email-sai');
    await tester.tap(signIn);
    await tester.pumpAndSettle();
    expect(find.text('Nhập email hợp lệ.'), findsOneWidget);
    await tester.tap(find.text('Đăng ký'));
    await tester.pumpAndSettle();
    expect(find.text('Đăng ký'), findsOneWidget);
    expect(find.text('Gửi mã xác nhận'), findsOneWidget);
    expect(find.text('email-sai'), findsNothing);
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Tên người dùng'),
      'Bạn tập đàn',
    );
    await tester.enterText(email, 'ban@example.com');
    await tester.enterText(password, 'DTLPS-test-original');
    await tester.ensureVisible(find.byTooltip('Hiện mật khẩu'));
    await tester.tap(find.byTooltip('Hiện mật khẩu'));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<EditableText>(
            find.descendant(of: password, matching: find.byType(EditableText)),
          )
          .obscureText,
      isFalse,
    );
    final confirmation = find.widgetWithText(
      TextFormField,
      'Nhập lại mật khẩu',
    );
    await tester.enterText(confirmation, 'wrong password');
    final submitRegistration = find.text('Gửi mã xác nhận');
    await tester.ensureVisible(submitRegistration);
    await tester.tap(submitRegistration);
    await tester.pumpAndSettle();
    expect(find.textContaining('Mật khẩu nhập lại chưa khớp'), findsOneWidget);
    await tester.enterText(confirmation, 'DTLPS-test-original');
    await tester.ensureVisible(submitRegistration);
    await tester.tap(submitRegistration);
    await tester.pumpAndSettle();
    expect(find.text('Nhập mã'), findsOneWidget);
    expect(
      find.text('Nhập mã 6 chữ số gửi đến ban@example.com.'),
      findsOneWidget,
    );
    final code = find.byType(TextFormField);
    expect(code, findsOneWidget);
    await tester.enterText(code, '654321');
    await tester.ensureVisible(find.text('Xác nhận mã'));
    await tester.tap(find.text('Xác nhận mã'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Không xác nhận được mã'), findsOneWidget);
    expect(find.text('Tập với micro'), findsNothing);
    await tester.enterText(code, '123456');
    await tester.ensureVisible(find.text('Xác nhận mã'));
    await tester.tap(find.text('Xác nhận mã'));
    await tester.pumpAndSettle();
    expect(find.text('Gọi dây Hò'), findsOneWidget);
    expect(find.text('Tập với micro'), findsOneWidget);
    expect(account.user?.userMetadata?['display_name'], 'Bạn tập đàn');
    await tester.tap(find.byTooltip('Quay lại'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Đăng xuất'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bắt đầu luyện'));
    await tester.pumpAndSettle();
    expect(signIn, findsOneWidget);
    await tester.enterText(email, 'ban@example.com');
    await tester.enterText(password, 'wrong password');
    await tester.tap(signIn);
    await tester.pumpAndSettle();
    expect(find.textContaining('Chưa đăng nhập được'), findsOneWidget);
    expect(find.text('Tập với micro'), findsNothing);

    await tester.ensureVisible(find.text('Đặt lại mật khẩu'));
    await tester.tap(find.text('Đặt lại mật khẩu'));
    await tester.pumpAndSettle();
    await tester.enterText(email, 'ban@example.com');
    await tester.tap(find.text('Gửi mã xác nhận'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Mã xác nhận'),
      '123456',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Mật khẩu mới'),
      'DTLPS-test-updated',
    );
    await tester.tap(find.text('Lưu mật khẩu'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Đã đặt mật khẩu'), findsOneWidget);
    expect(find.text('Tập với micro'), findsNothing);
    await tester.enterText(password, 'DTLPS-test-updated');
    await tester.ensureVisible(signIn);
    await tester.tap(signIn);
    await tester.pumpAndSettle();
    expect(find.text('Gọi dây Hò'), findsOneWidget);
    expect(find.text('Tập với micro'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Guide lần đầu mở bài, chỉ từng nút và có thể mở lại', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 720);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({});
    final account = await _account(signedIn: true);
    await tester.runAsync(() async {
      await tester.pumpWidget(DtlpsApp(account: account));
      await Catalog.load();
    });
    await tester.pumpAndSettle();
    expect(find.text('Mở bài tập đầu tiên'), findsOneWidget);
    await tester.tap(find.text('Mở bài này'));
    await tester.pumpAndSettle();
    expect(find.text('Chọn đoạn tập'), findsOneWidget);
    await tester.tap(find.text('Tiếp theo'));
    await tester.pumpAndSettle();
    expect(find.text('Bước 2/4'), findsOneWidget);
    await tester.tap(find.text('Bỏ qua'));
    await tester.pumpAndSettle();
    expect(find.text('Bước 2/4'), findsNothing);
    await tester.tap(find.byTooltip('Hướng dẫn'));
    await tester.pumpAndSettle();
    expect(find.text('Bước 1/4'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}

Future<AccountSession> _account({required bool signedIn}) async {
  FlutterSecureStorage.setMockInitialValues({});
  final expires = DateTime.now().millisecondsSinceEpoch ~/ 1000 + 3600;
  final claims = base64Url.encode(utf8.encode(jsonEncode({'exp': expires})));
  final user = <String, Object>{
    'id': 'be16220a-21c1-4ca6-b7a9-c6e70e9e47d7',
    'aud': 'authenticated',
    'email': 'ban@example.com',
    'app_metadata': <String, Object>{},
    'user_metadata': <String, Object>{},
    'created_at': '2026-12-08T00:00:00Z',
  };
  String? password;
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
          password = data['password'] as String;
          if (request.url.path == '/signup') {
            user['user_metadata'] = data['data'] as Object;
          }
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
