import 'dart:async';
import 'dart:typed_data';

import 'package:luyen_tranh_mobile/catalog.dart';
import 'package:luyen_tranh_mobile/practice/audio_signal.dart';
import 'package:luyen_tranh_mobile/practice/practice_page.dart';
import 'package:luyen_tranh_mobile/practice/practice_session.dart';
import 'package:luyen_tranh_mobile/practice/progress.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:record_platform_interface/record_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

void main() {
  test(
    'Chọn nguồn USB, hiệu chỉnh 8 nhịp và giữ đúng nguồn qua các lượt',
    () async {
      final oldMic = RecordPlatform.instance;
      final oldPrefs = SharedPreferencesAsyncPlatform.instance;
      final mic = _SyntheticMic();
      RecordPlatform.instance = mic;
      SharedPreferencesAsyncPlatform.instance =
          InMemorySharedPreferencesAsync.empty();
      final store = ProgressStore();
      final session = PracticeSession(store);

      addTearDown(() async {
        await session.stop();
        session.dispose();
        await mic.audio.close();
        RecordPlatform.instance = oldMic;
        SharedPreferencesAsyncPlatform.instance = oldPrefs;
      });

      final wav = renderSample((
        tones: [
          (start: 0.24, duration: 0.18, hz: 261.626),
          for (var beat = 0; beat < 8; beat++)
            (start: 1.39 + beat, duration: 0.18, hz: 261.626),
        ],
        duration: 9.1,
      ));
      final pcm = Uint8List((wav.length - 44) * 2);
      for (var i = 44; i < wav.length; i += 2) {
        final target = (i - 44) * 2;
        pcm.setRange(target, target + 2, wav, i);
        pcm.setRange(target + 2, target + 4, wav, i);
      }

      final inputs = await session.audioInputs();
      final usb = inputs.choices.entries
          .singleWhere((entry) => entry.key.isNotEmpty)
          .key;
      expect(inputs.selected, isEmpty);
      await session.record(audioInput: usb);
      expect(mic.config?.device?.id, 'usb-luyen_tranh');
      var index = 0;
      void feed(int until) {
        for (; index < until; index += 2048) {
          mic.audio.add(
            Uint8List.sublistView(
              pcm,
              index,
              (index + 2048).clamp(0, pcm.length),
            ),
          );
        }
      }

      feed(8192);
      await Future<void>.delayed(const Duration(milliseconds: 10));
      expect(session.mode, PracticeMode.checking);
      expect(session.heardPluck, isFalse);
      session.startCalibration();
      expect(session.mode, PracticeMode.checking);

      feed(49152);
      await Future<void>.delayed(const Duration(milliseconds: 10));
      expect(session.heardPluck, isTrue);
      session.startCalibration();
      expect(session.mode, PracticeMode.calibrating);
      final finished = Completer<void>();
      session.addListener(() {
        if (!session.busy && !finished.isCompleted) finished.complete();
      });
      feed(pcm.length);
      await finished.future.timeout(const Duration(seconds: 4));
      expect(session.message, startsWith('Đã hiệu chỉnh nguồn thu'));
      expect((await store.offsetFor(usb))!.abs(), lessThanOrEqualTo(250));
      expect(await store.offsetFor('mic-local'), isNull);
      expect(await store.audioInput(), usb);
      expect(mic.stopped, isTrue);

      mic.config = null;
      await session.record();
      expect(mic.config?.device?.id, 'usb-luyen_tranh');
      mic.configChanged!(
        mic.config!.copyWith(device: (value: _SyntheticMic.builtIn)),
      );
      await session.stop();
      expect(session.message, contains('Nguồn thu bị gián đoạn'));

      mic.usbConnected = false;
      mic.config = null;
      await session.record();
      expect(mic.config, isNull);
      expect(session.message, contains('USB đã chọn chưa kết nối'));
      expect(await store.audioInput(), usb);

      await session.record(audioInput: '');
      expect(mic.config?.device?.id, 'mic-local');
      expect(await store.audioInput(), isEmpty);
    },
  );

  testWidgets('Hộp hiệu chỉnh 320px chọn và mở card USB', (tester) async {
    final oldMic = RecordPlatform.instance;
    final oldPrefs = SharedPreferencesAsyncPlatform.instance;
    final mic = _SyntheticMic();
    RecordPlatform.instance = mic;
    SharedPreferencesAsyncPlatform.instance =
        InMemorySharedPreferencesAsync.empty();
    SharedPreferences.setMockInitialValues({'luyen-tranh.guide.practice.v1': true});
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(() async {
      RecordPlatform.instance = oldMic;
      SharedPreferencesAsyncPlatform.instance = oldPrefs;
      await mic.audio.close();
    });

    final catalog = (await tester.runAsync(Catalog.load))!;
    await tester.pumpWidget(
      MaterialApp(
        home: PracticePage(
          song: catalog.songs.first,
          instruments: catalog.instruments,
          store: ProgressStore(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Hiệu chỉnh micro'));
    await tester.tap(find.text('Hiệu chỉnh micro'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Micro tích hợp'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('USB · Card thu âm').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bật và kiểm tra nguồn thu'));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pump();
    expect(mic.config?.device?.id, 'usb-luyen_tranh');
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump();
  });
}

class _SyntheticMic extends RecordPlatform {
  static const builtIn = InputDevice(
    id: 'mic-local',
    label: 'Micro thử nghiệm',
    type: InputDeviceType.builtIn,
  );
  final audio = StreamController<Uint8List>.broadcast();
  bool stopped = false;
  bool usbConnected = true;
  RecordConfig? config;
  void Function(RecordConfig)? configChanged;

  @override
  Future<void> create(String recorderId) async {}

  @override
  Future<bool> hasPermission(String recorderId, {bool request = true}) async =>
      true;

  @override
  Future<List<InputDevice>> listInputDevices(String recorderId) async => [
    builtIn,
    if (usbConnected)
      const InputDevice(
        id: 'usb-luyen_tranh',
        label: 'Card thu âm',
        type: InputDeviceType.usb,
      ),
  ];

  @override
  Stream<RecordState> onStateChanged(String recorderId) => const Stream.empty();

  @override
  void setOnConfigChanged(
    String recorderId,
    void Function(RecordConfig config)? callback,
  ) => configChanged = callback;

  @override
  Future<Stream<Uint8List>> startStream(
    String recorderId,
    RecordConfig config,
  ) async {
    stopped = false;
    this.config = config;
    return audio.stream;
  }

  @override
  Future<String?> stop(String recorderId) async {
    stopped = true;
    return null;
  }

  @override
  Future<bool> isRecording(String recorderId) async => !stopped;

  @override
  Future<void> dispose(String recorderId) async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
