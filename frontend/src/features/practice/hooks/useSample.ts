import { useCallback, useEffect, useRef, useState } from "react";

type Tone = { start: number; duration: number; hz: number | null };

function scheduleTone(context: AudioContext, tone: Tone, start: number) {
  const hz = tone.hz;
  if (hz === null) return;
  const duration = Math.min(1.5, tone.duration + 0.16);
  const time = start + tone.start;
  const harmonics = [1, 0.31, 0.14, 0.08];
  harmonics.forEach((volume, index) => {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.value = hz * (index + 1);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume * 0.16, time + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration / (1 + index * 0.32));
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(time);
    oscillator.stop(time + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  });
}

export function useSample() {
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [error, setError] = useState("");
  const active = useRef<{ context: AudioContext; frame: number } | null>(null);

  const release = useCallback(() => {
    const previous = active.current;
    active.current = null;
    if (previous) {
      cancelAnimationFrame(previous.frame);
      if (previous.context.state !== "closed") void previous.context.close().catch(() => {});
    }
  }, []);

  const stop = useCallback(() => {
    release();
    setElapsed(null);
    setError("");
  }, [release]);

  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      release();
    };
  }, [release, stop]);

  async function play(tones: readonly Tone[], duration: number) {
    stop();
    let run: typeof active.current = null;
    try {
      const context = new AudioContext({ latencyHint: "interactive" });
      run = { context, frame: 0 };
      active.current = run;
      setElapsed(-0.1);
      await context.resume();
      if (active.current !== run) return;
      const start = context.currentTime + 0.1;
      for (const tone of tones) scheduleTone(context, tone, start);
      const tick = () => {
        if (active.current !== run || !run) return;
        const seconds = context.currentTime - start;
        if (seconds >= duration + 0.15) {
          stop();
          return;
        }
        setElapsed(Math.min(seconds, duration));
        run.frame = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      if (active.current !== run) return;
      stop();
      setError("Chưa phát được âm mẫu. Hãy thử bấm nghe lại.");
    }
  }

  return { elapsed, error, play, stop };
}
