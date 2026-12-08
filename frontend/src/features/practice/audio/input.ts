import workletUrl from "./pluck.worklet.ts?worker&url";
import { estimatePitch, type DetectorReading, type Meter } from "./dsp";

export type InputReading = Meter | { kind: "pluck"; at: number; hz: number | null };

export async function openMicrophone(
  signal: AbortSignal,
  onReading: (reading: InputReading) => void,
  onInterrupt: (reason: string) => void,
  deviceId: string,
) {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
    throw new Error("Micro cần trình duyệt hỗ trợ Web Audio và địa chỉ HTTPS hoặc localhost.");
  }

  const context = new AudioContext({ latencyHint: "interactive" });
  const devices = navigator.mediaDevices;
  let stream: MediaStream | undefined;
  let track: MediaStreamTrack | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let worklet: AudioWorkletNode | undefined;
  let closed = false;

  function dispose() {
    if (closed) return;
    closed = true;
    signal.removeEventListener("abort", dispose);
    track?.removeEventListener("ended", onEnded);
    devices.removeEventListener("devicechange", onDeviceChange);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", onPageHide);
    if (worklet) {
      worklet.port.onmessage = null;
      worklet.port.close();
    }
    source?.disconnect();
    worklet?.disconnect();
    stream?.getTracks().forEach((item) => item.stop());
    if (context.state !== "closed") void context.close().catch(() => {});
  }

  function interrupt(reason: string) {
    if (closed) return;
    dispose();
    onInterrupt(reason);
  }
  const onEnded = () => interrupt("Micro đã ngắt. Kết nối lại thiết bị thu rồi thử tiếp.");
  const onDeviceChange = () => interrupt("Thiết bị âm thanh đã thay đổi. Kiểm tra lại nguồn thu rồi bắt đầu lại.");
  const onPageHide = () => interrupt("Bạn đã rời màn hình này. Micro đã dừng.");
  const onVisibilityChange = () => {
    if (document.hidden) onPageHide();
  };

  signal.addEventListener("abort", dispose, { once: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", onPageHide);
  try {
    await Promise.all([
      context.resume(),
      context.audioWorklet.addModule(workletUrl),
      devices.getUserMedia({
        audio: {
          echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1,
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        },
        video: false,
      }).then((media) => {
        stream = media;
        if (closed) media.getTracks().forEach((item) => item.stop());
      }),
    ]);
    if (closed || !stream) return null;
    track = stream.getAudioTracks()[0];
    if (!track || track.readyState !== "live") throw new Error("Chưa tìm thấy tín hiệu từ micro.");
    const settings = track.getSettings();
    if (deviceId && settings.deviceId !== deviceId) {
      throw new Error("Trình duyệt chưa mở đúng nguồn thu. Chọn lại nguồn trong Thiết lập micro.");
    }
    track.addEventListener("ended", onEnded, { once: true });
    source = context.createMediaStreamSource(stream);
    worklet = new AudioWorkletNode(context, "luyen-tranh-pluck", { outputChannelCount: [1] });
    worklet.port.onmessage = ({ data }: MessageEvent<DetectorReading>) => {
      if (closed) return;
      onReading(data.kind === "meter" ? data : {
        kind: "pluck", at: data.at, hz: estimatePitch(data.samples, data.rate),
      });
    };
    source.connect(worklet).connect(context.destination);
    devices.addEventListener("devicechange", onDeviceChange);
    return {
      context,
      key: `${settings.deviceId ?? ""}:${settings.groupId ?? ""}:${track.label}@${context.sampleRate}`,
      label: track.label || "Micro mặc định",
    };
  } catch (error) {
    const cancelled = closed;
    dispose();
    if (cancelled) return null;
    throw error;
  }
}

export function microphoneError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") return "Chưa có quyền micro. Bật quyền ở cạnh thanh địa chỉ rồi thử lại.";
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      return "Không tìm thấy nguồn thu đã chọn. Kết nối lại thiết bị hoặc đổi Nguồn thu trong Thiết lập micro.";
    }
    if (error.name === "NotReadableError") return "Micro đang bận hoặc chưa sẵn sàng. Đóng ứng dụng đang dùng micro rồi thử lại.";
    return "Không mở được micro. Hãy tải lại trang rồi thử lại.";
  }
  return error instanceof Error ? error.message : "Không mở được micro.";
}
