import 'dart:typed_data';

import 'package:dtlps_mobile/catalog.dart';
import 'package:dtlps_mobile/main.dart';
import 'package:dtlps_mobile/practice/audio_signal.dart';
import 'package:dtlps_mobile/practice/scoring.dart';
import 'package:flutter_test/flutter_test.dart';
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
      expect(slow.targets.first.tone.hz, 261.626);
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
    await tester.runAsync(() async {
      await tester.pumpWidget(const DtlpsApp());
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
  testWidgets('Màn tài khoản kiểm tra email và đổi giữa đăng nhập, đăng ký', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({'dtlps.guide.library.v1': true});
    await tester.runAsync(() async {
      await tester.pumpWidget(const DtlpsApp());
      await Catalog.load();
    });
    await tester.pumpAndSettle();
    await tester.tap(find.text('Đăng nhập'));
    await tester.pumpAndSettle();
    final email = find.byType(TextFormField);
    await tester.enterText(email, 'email-sai');
    await tester.tap(find.text('Gửi liên kết đăng nhập'));
    await tester.pumpAndSettle();
    expect(find.text('Nhập email hợp lệ.'), findsOneWidget);
    await tester.tap(find.text('Đăng ký'));
    await tester.pumpAndSettle();
    expect(find.text('Gửi liên kết đăng ký'), findsOneWidget);
    expect(find.text('email-sai'), findsNothing);
    await tester.enterText(email, 'ban@example.com');
    await tester.tap(find.text('Gửi liên kết đăng ký'));
    await tester.pumpAndSettle();
    expect(
      find.text('Email hợp lệ. Bản xem trước chưa gửi liên kết.'),
      findsOneWidget,
    );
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
    await tester.runAsync(() async {
      await tester.pumpWidget(const DtlpsApp());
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
