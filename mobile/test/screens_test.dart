import 'dart:convert';

import 'package:dtlps_mobile/admin_page.dart';
import 'package:dtlps_mobile/catalog.dart';
import 'package:dtlps_mobile/main.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

import 'account_fixture.dart';

void main() {
  testWidgets('Bốn tab mở được trên màn 320px', (tester) async {
    SharedPreferences.setMockInitialValues({});
    SharedPreferencesAsyncPlatform.instance =
        InMemorySharedPreferencesAsync.empty();
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final account = await testAccount(signedIn: true);
    await tester.runAsync(() async {
      await tester.pumpWidget(DtlpsApp(account: account));
      await Catalog.load();
    });
    await tester.pumpAndSettle();
    if (find.text('Bỏ qua').evaluate().isNotEmpty) {
      await tester.tap(find.text('Bỏ qua'));
      await tester.pumpAndSettle();
    }
    for (final (tab, text) in [
      ('Tiến độ', 'Chưa có lượt luyện'),
      ('Lên dây', 'Lên dây đàn'),
      ('Giới thiệu', 'Đàn tranh Việt Nam'),
    ]) {
      await tester.tap(find.text(tab).last);
      await tester.pumpAndSettle();
      expect(find.text(text, skipOffstage: false), findsOneWidget, reason: tab);
      expect(tester.takeException(), isNull, reason: tab);
    }
  });

  testWidgets('Quản trị mở bằng token rồi xuất bản bài', (tester) async {
    final sent = <http.Request>[];
    final client = MockClient((request) async {
      sent.add(request);
      return http.Response('{}', 200);
    });
    await tester.pumpWidget(
      MaterialApp(
        home: AdminPage(api: 'http://api.test/', client: client),
      ),
    );
    await tester.enterText(find.byKey(const ValueKey('token')), 'token-thu');
    await tester.tap(find.text('Mở quyền quản trị'));
    await tester.pumpAndSettle();
    for (final (name, text) in [
      ('title', 'Bài thử'),
      ('code', 'bai-thu'),
      ('source', 'Nhóm'),
      ('chart', 'Sol Đô/0.5 Mi+'),
    ]) {
      final field = find.byKey(ValueKey(name));
      await tester.ensureVisible(field);
      await tester.enterText(field, text);
    }
    await tester.ensureVisible(find.text('Xuất bản bài tập'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Xuất bản bài tập'));
    await tester.pumpAndSettle();
    expect(sent.last.url.toString(), 'http://api.test/api/catalog/songs');
    expect(sent.last.headers['Authorization'], 'Bearer token-thu');
    expect(jsonDecode(sent.last.body)['code'], 'bai-thu');
    expect(jsonDecode(sent.last.body)['chart'], 'Hò Xang/0.5 Cống+');
    expect(find.text('Đã xuất bản Bài thử.'), findsOneWidget);
  });
}
