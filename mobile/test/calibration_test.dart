import 'dart:async';
import 'dart:typed_data';

import 'package:dtlps_mobile/practice/audio_signal.dart';
import 'package:dtlps_mobile/practice/practice_session.dart';
import 'package:dtlps_mobile/practice/progress.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:record_platform_interface/record_platform_interface.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

void main() {
  test(
    'Gảy thử trước khi đếm, hiệu chỉnh đủ 8 nhịp và lưu trên đúng micro',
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

      await session.record();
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
      expect(session.message, startsWith('Đã hiệu chỉnh micro'));
      expect(
        (await store.offsetFor('mic-local'))!.abs(),
        lessThanOrEqualTo(250),
      );
      expect(await store.offsetFor('mic-khac'), isNull);
      expect(mic.stopped, isTrue);
    },
  );
}

class _SyntheticMic extends RecordPlatform {
  final audio = StreamController<Uint8List>.broadcast();
  bool stopped = false;

  @override
  Future<void> create(String recorderId) async {}

  @override
  Future<bool> hasPermission(String recorderId, {bool request = true}) async =>
      true;

  @override
  Future<List<InputDevice>> listInputDevices(String recorderId) async => const [
    InputDevice(
      id: 'mic-local',
      label: 'Micro thử nghiệm',
      type: InputDeviceType.builtIn,
    ),
  ];

  @override
  Stream<RecordState> onStateChanged(String recorderId) => const Stream.empty();

  @override
  void setOnConfigChanged(
    String recorderId,
    void Function(RecordConfig config)? callback,
  ) {}

  @override
  Future<Stream<Uint8List>> startStream(
    String recorderId,
    RecordConfig config,
  ) async => audio.stream;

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
