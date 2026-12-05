import workletUrl from "./pluck.worklet.ts?worker&url";
import { estimatePitch, type DetectorReading, type Meter } from "./dsp";

export type InputReading = Meter | { kind: "pluck"; at: number; hz: number | null };

export async function openMicrophone(
  signal: AbortSignal,
  onReading: (reading: InputReading) => void,
  onInterrupt: (reason: string) => void,
) {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
    throw new DOMException("", "NotSupportedError");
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
  const onEnded = () => interrupt("Micro đã ngắt. Hãy kết nối lại rồi bật micro.");
  const onDeviceChange = () => interrupt("Thiết bị âm thanh đã thay đổi. Hãy kiểm tra và hiệu chỉnh lại micro.");
  const onPageHide = () => interrupt("Micro đã dừng khi bạn rời trang. Hãy bật lại micro để tiếp tục.");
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
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
        video: false,
      }).then((media) => {
        stream = media;
        if (closed) media.getTracks().forEach((item) => item.stop());
      }),
    ]);
    if (closed || !stream) return null;
    track = stream.getAudioTracks()[0];
    if (!track || track.readyState !== "live") throw new DOMException("", "NotFoundError");
    track.addEventListener("ended", onEnded, { once: true });
    source = context.createMediaStreamSource(stream);
    worklet = new AudioWorkletNode(context, "dtlps-pluck", { outputChannelCount: [1] });
    worklet.port.onmessage = ({ data }: MessageEvent<DetectorReading>) => {
      if (closed) return;
      onReading(data.kind === "meter" ? data : {
        kind: "pluck", at: data.at, hz: estimatePitch(data.samples, data.rate),
      });
    };
    source.connect(worklet).connect(context.destination);
    devices.addEventListener("devicechange", onDeviceChange);
    const settings = track.getSettings();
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
    if (error.name === "NotSupportedError") return window.isSecureContext
      ? "Trình duyệt này chưa hỗ trợ tập với micro. Hãy thử bằng trình duyệt mới hơn."
      : "Mở trang qua HTTPS hoặc localhost để dùng micro.";
    if (error.name === "NotAllowedError") return "Chưa có quyền micro. Cho phép dùng micro trong cài đặt trang rồi thử lại.";
    if (error.name === "NotFoundError") return "Không tìm thấy micro. Hãy kết nối micro rồi thử lại.";
    if (error.name === "NotReadableError") return "Micro đang bận hoặc chưa sẵn sàng. Đóng ứng dụng đang dùng micro rồi thử lại.";
  }
  return "Không mở được micro. Kiểm tra kết nối micro rồi thử lại.";
}
