import 'dart:async';
import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:record/record.dart';

import 'audio_signal.dart';
import 'progress.dart';
import 'scoring.dart';

enum PracticeMode {
  idle,
  sample,
  openingMic,
  checking,
  calibrating,
  grading,
  closing,
}

class PracticeSession extends ChangeNotifier {
  PracticeSession(this._store);

  final ProgressStore _store;
  AudioPlayer? _player;
  AudioRecorder? _recorder;
  final _listeners = <StreamSubscription<dynamic>>[];
  Future<void> _closing = Future.value();
  Timer? _timer;
  int _run = 0;
  bool _disposed = false;
  bool _recording = false;
  Future<String> Function()? _pendingSave;
  VoidCallback? _beginCalibration;

  PracticeMode mode = PracticeMode.idle;
  double? elapsed;
  double level = 0;
  bool heardPluck = false;
  bool needsCalibration = false;
  String message = '';
  String? inputLabel;
  Score? score;
  PracticeSummary? result;

  bool get busy => mode != PracticeMode.idle;
  bool get canRetrySave => _pendingSave != null && !busy;
  bool _current(int run) => !_disposed && run == _run;

  AudioRecorder get _audioRecorder => _recorder ??= AudioRecorder();

  String _usbKey(InputDevice device) =>
      'usb:${Uri.encodeComponent(device.id)}:${device.label}';

  String _usbLabel(InputDevice device) =>
      device.label.isEmpty ? 'Nguồn thu USB' : 'USB · ${device.label}';

  Future<({String selected, Map<String, String> choices})> audioInputs() async {
    final inputs = await _audioRecorder.listInputDevices();
    return (
      selected: await _store.audioInput(),
      choices: {
        '': 'Micro tích hợp',
        for (final device in inputs)
          if (device.type == InputDeviceType.usb)
            _usbKey(device): _usbLabel(device),
      },
    );
  }

  void reset() {
    elapsed = null;
    level = 0;
    heardPluck = false;
    needsCalibration = false;
    message = '';
    score = null;
    result = null;
    _pendingSave = null;
  }

  Future<void> play(List<Tone> tones, double duration) async {
    if (busy) return;
    reset();
    final run = ++_run;
    mode = PracticeMode.sample;
    notifyListeners();
    const failure = 'Chưa phát được âm mẫu. Bấm nghe lại để thử.';
    try {
      final bytes = await compute(renderSample, (
        tones: tones,
        duration: duration,
      ));
      if (!_current(run)) return;
      final player = _player ??= AudioPlayer();
      _listeners.add(
        player.onPositionChanged.listen((position) {
          if (!_current(run)) return;
          elapsed = position.inMilliseconds / 1000;
          notifyListeners();
        }),
      );
      _listeners.add(
        player.onPlayerComplete.listen(
          (_) {
            if (_current(run)) unawaited(stop());
          },
          onError: (Object _) {
            if (_current(run)) unawaited(stop(failure));
          },
        ),
      );
      await player.play(BytesSource(bytes, mimeType: 'audio/wav'));
    } catch (_) {
      if (_current(run)) await stop(failure);
    }
  }

  Future<void> record({
    ({
      Exercise exercise,
      VoidCallback start,
      Future<void> Function(Score) save,
    })?
    attempt,
    String? audioInput,
  }) async {
    if (busy) return;
    final exercise = attempt?.exercise;
    reset();
    final run = ++_run;
    mode = PracticeMode.openingMic;
    inputLabel = null;
    notifyListeners();
    const interrupted =
        'Nguồn thu bị gián đoạn. Kết nối lại thiết bị rồi bắt đầu lại.';
    const unsupported =
        'Chưa nhận được âm thanh. Kiểm tra nguồn thu và quyền micro rồi thử lại.';

    try {
      final recorder = _audioRecorder;
      final permitted = await recorder.hasPermission();
      if (!_current(run)) return;
      if (!permitted) {
        await stop(
          'Hãy cấp quyền micro trong phần Cài đặt của điện thoại rồi thử lại.',
        );
        return;
      }
      await recorder.ios?.setAudioSessionCategory(
        options: [IosAudioCategoryOptions.defaultToSpeaker],
      );
      if (!_current(run)) return;
      final selected = audioInput ?? await _store.audioInput();
      if (!_current(run)) return;
      final inputs = await recorder.listInputDevices();
      if (!_current(run)) return;
      // Trình duyệt không cho biết loại micro: lấy micro mặc định (đứng đầu).
      final input = inputs
          .where(
            (device) => selected.isEmpty
                ? kIsWeb || device.type == InputDeviceType.builtIn
                : device.type == InputDeviceType.usb &&
                      _usbKey(device) == selected,
          )
          .firstOrNull;
      if (input == null) {
        needsCalibration = selected.isNotEmpty;
        await stop(
          selected.isEmpty ? unsupported : 'Nguồn thu USB đã chọn chưa kết nối. Cắm lại card hoặc chọn nguồn khác trong Hiệu chỉnh micro.',
        );
        return;
      }
      if (audioInput != null) {
        try {
          await _store.saveAudioInput(audioInput);
        } catch (_) {
          if (_current(run)) {
            await stop('Chưa lưu được nguồn thu. Kiểm tra bộ nhớ rồi thử lại.');
          }
          return;
        }
        if (!_current(run)) return;
      }
      inputLabel = selected.isEmpty ? 'Micro tích hợp' : _usbLabel(input);
      final calibrationKey = selected.isEmpty ? input.id : selected;
      // Chưa hiệu chỉnh vẫn tập được, coi độ trễ bằng 0.
      final offset = exercise == null
          ? null
          : await _store.offsetFor(calibrationKey) ?? 0;
      if (!_current(run)) return;
      await recorder.setOnConfigChanged((config) {
        if (!_current(run)) return;
        if (config.device?.id != input.id) {
          unawaited(stop(interrupted));
        } else if (config.sampleRate != micSampleRate ||
            config.numChannels != 1) {
          unawaited(
            stop(
              'Chọn nguồn thu hỗ trợ âm thanh mono 48 kHz trong Hiệu chỉnh micro.',
            ),
          );
        }
      });
      if (!_current(run)) return;
      _recording = true;
      final stream = await recorder.startStream(
        RecordConfig(
          encoder: AudioEncoder.pcm16bits,
          sampleRate: micSampleRate,
          numChannels: 1,
          device: input,
          streamBufferSize: 2048,
          audioRouteChange: AudioRouteChangeMode.stop,
          androidConfig: const AndroidRecordConfig(
            manageBluetooth: false,
            audioSource: AndroidAudioSource.mic,
          ),
          iosConfig: const IosRecordConfig(
            categoryOptions: [IosAudioCategoryOption.defaultToSpeaker],
          ),
        ),
      );
      if (!_current(run)) return;

      final detector = PluckDetector();
      final watch = Stopwatch()..start();
      double now() =>
          watch.elapsedMicroseconds / Duration.microsecondsPerSecond;
      double? origin;
      double? startAt;
      var lastChunk = now();
      var badReadings = 0;
      final onsets = <double>[];
      final grading = exercise == null ? null : Score(exercise);
      score = grading;
      _beginCalibration = () {
        startAt = now() + 1.2;
        onsets.clear();
        elapsed = -1.2;
        mode = PracticeMode.calibrating;
        notifyListeners();
      };
      _listeners.add(
        recorder.onStateChanged().listen(
          (state) {
            if (_current(run) && state != RecordState.record) {
              unawaited(stop(interrupted));
            }
          },
          onError: (Object _) {
            if (_current(run)) unawaited(stop(interrupted));
          },
        ),
      );
      _listeners.add(
        stream.listen(
          (bytes) {
            if (!_current(run) || bytes.isEmpty) return;
            lastChunk = now();
            // shortcut: Neo vào gói PCM đầu, dùng timestamp phần cứng nếu sai số vượt ngưỡng nghiệm thu.
            final firstSample = origin ??=
                lastChunk - bytes.length / (2 * micSampleRate);
            if (mode == PracticeMode.openingMic) {
              mode = exercise == null
                  ? PracticeMode.checking
                  : PracticeMode.grading;
              if (exercise != null) {
                attempt?.start();
                startAt = lastChunk + exercise.countIn + 0.12;
              }
            }
            final first = startAt;
            try {
              detector.read(
                bytes,
                (at, hz) {
                  if (!_current(run)) return;
                  final time = firstSample + at;
                  if (grading != null && first != null) {
                    grading.add(time - first - offset! / 1000, hz);
                  } else if (hz != null) {
                    if (first == null) {
                      heardPluck = true;
                    } else {
                      onsets.add(time);
                    }
                  }
                },
                (at, rms, peak, noise) {
                  if (!_current(run)) return;
                  level = rms;
                  badReadings = peak >= 0.98 || noise > 0.035
                      ? badReadings + 1
                      : 0;
                  if (badReadings >= 13) {
                    unawaited(
                      stop(
                        'Micro quá nhiễu hoặc vỡ tiếng. Hãy đổi khoảng cách rồi thử lại.',
                      ),
                    );
                    return;
                  }
                  if (first == null) return;
                  final through = firstSample + at - analysisDelay;
                  if (grading != null) {
                    final processed = through - first - offset! / 1000;
                    grading.advance(processed);
                    if (processed <= exercise!.end) return;
                    result = grading.summarize();
                    unawaited(
                      _end(
                        persist: () async {
                          await attempt!.save(grading);
                          return 'Đã lưu lượt tập trên điện thoại.';
                        },
                      ),
                    );
                  } else if (through > first + 7.3) {
                    final measured = calculateOffset(onsets, first);
                    if (measured == null) {
                      startAt = null;
                      elapsed = null;
                      mode = PracticeMode.checking;
                      message = 'Chưa đo được độ trễ ổn định. Bấm Hiệu chỉnh 8 nhịp để gảy lại.';
                    } else {
                      unawaited(
                        _end(
                          persist: () async {
                            await _store.saveOffset(calibrationKey, measured);
                            return 'Đã hiệu chỉnh nguồn thu ($measured ms). Bạn có thể tập với micro.';
                          },
                        ),
                      );
                    }
                  }
                },
              );
            } on FormatException {
              unawaited(stop(unsupported));
            }
          },
          onError: (Object _) {
            if (_current(run)) unawaited(stop(interrupted));
          },
          onDone: () {
            if (_current(run)) unawaited(stop(interrupted));
          },
        ),
      );
      _timer = Timer.periodic(const Duration(milliseconds: 32), (_) {
        if (!_current(run)) return;
        final current = now();
        if (current - lastChunk > 1.2) {
          unawaited(stop(unsupported));
          return;
        }
        if (startAt case final double first) {
          elapsed = math.min(current - first, exercise?.duration ?? 7.0);
        }
        notifyListeners();
      });
    } catch (_) {
      if (_current(run)) await stop(unsupported);
    }
  }

  Future<void> stop([String? notice]) => _end(notice: notice);

  void startCalibration() {
    if (mode == PracticeMode.checking && heardPluck) {
      message = '';
      _beginCalibration?.call();
    }
  }

  Future<void> retrySave() async {
    if (!canRetrySave) return;
    mode = PracticeMode.closing;
    notifyListeners();
    _closing = _savePending();
    await _closing;
    mode = PracticeMode.idle;
    if (!_disposed) notifyListeners();
  }

  Future<void> _savePending() async {
    final save = _pendingSave;
    if (save == null) return;
    try {
      message = await save();
      _pendingSave = null;
    } catch (_) {
      message = 'Chưa lưu được. Kiểm tra bộ nhớ rồi bấm Lưu lại.';
    }
  }

  Future<void> _end({String? notice, Future<String> Function()? persist}) {
    if (mode == PracticeMode.idle || mode == PracticeMode.closing) {
      return _closing;
    }
    _run++;
    final playing = mode == PracticeMode.sample;
    mode = PracticeMode.closing;
    _timer?.cancel();
    _beginCalibration = null;
    elapsed = null;
    level = 0;
    _closing = _release(playing).then((released) async {
      message = notice ?? '';
      _pendingSave = persist;
      await _savePending();
      if (!released) {
        message = '$message Âm thanh bị gián đoạn. Hãy mở lại bài tập.'.trim();
      }
      mode = PracticeMode.idle;
      if (!_disposed) notifyListeners();
    });
    if (!_disposed) notifyListeners();
    return _closing;
  }

  Future<bool> _release(bool playing) async {
    final listeners = List.of(_listeners);
    _listeners.clear();
    final recording = _recording;
    _recording = false;
    try {
      await Future.wait(listeners.map((listener) => listener.cancel()));
      if (playing) await _player?.stop();
      if (recording) await _recorder?.stop();
      return true;
    } catch (_) {
      await _disposeAudio();
      return false;
    }
  }

  Future<void> _disposeAudio() async {
    final recorder = _recorder;
    final player = _player;
    _recorder = null;
    _player = null;
    await Future.wait([
      if (recorder != null) recorder.dispose().catchError((Object _) {}),
      if (player != null) player.dispose().catchError((Object _) {}),
    ]);
  }

  @override
  void dispose() {
    _disposed = true;
    unawaited(stop().then((_) => _disposeAudio()));
    super.dispose();
  }
}
