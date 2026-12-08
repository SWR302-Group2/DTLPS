import 'dart:async';
import 'dart:typed_data';

import 'package:record/record.dart';

import 'dsp.dart';

const sampleRate = 48000;

/// Đọc PCM 16 bit từ micro và đẩy qua bộ dò. Âm thanh chỉ nằm trong bộ nhớ, không lưu file, không gửi đi.
class Microphone {
  final _recorder = AudioRecorder();
  StreamSubscription<Uint8List>? _subscription;

  /// Trả về false nếu người dùng chưa cho quyền micro.
  Future<bool> start(void Function(Reading) onReading) async {
    if (!await _recorder.hasPermission()) return false;
    final detector = TunerDetector(sampleRate);
    final stream = await _recorder.startStream(
      const RecordConfig(
        encoder: AudioEncoder.pcm16bits,
        sampleRate: sampleRate,
        numChannels: 1,
        // Tắt mọi xử lý giọng nói của điện thoại vì chúng làm méo tiếng đàn.
        autoGain: false,
        echoCancel: false,
        noiseSuppress: false,
        androidConfig: AndroidRecordConfig(
          audioSource: AndroidAudioSource.voiceRecognition,
        ),
      ),
    );
    final decoder = PcmDecoder();
    _subscription = stream.listen(
      (bytes) => detector.read(decoder.add(bytes), onReading),
    );
    return true;
  }

  Future<void> stop() async {
    await _subscription?.cancel();
    _subscription = null;
    await _recorder.stop();
  }

  Future<void> dispose() async {
    await stop();
    await _recorder.dispose();
  }
}

/// Đổi PCM 16 bit little-endian sang số thực; giữ lại byte lẻ khi một gói cắt giữa mẫu.
class PcmDecoder {
  int? _carry;

  Float32List add(Uint8List bytes) {
    final carry = _carry;
    final all = carry == null
        ? bytes
        : (Uint8List(bytes.length + 1)
            ..[0] = carry
            ..setAll(1, bytes));
    _carry = all.length.isOdd ? all.last : null;
    final data = ByteData.sublistView(all);
    final samples = Float32List(all.length ~/ 2);
    for (var i = 0; i < samples.length; i++) {
      samples[i] = data.getInt16(i * 2, Endian.little) / 32768;
    }
    return samples;
  }
}
