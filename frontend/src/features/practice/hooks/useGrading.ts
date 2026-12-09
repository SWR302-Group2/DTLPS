import { useCallback, useEffect, useRef, useState } from "react";
import { getCalibration } from "@/lib/practiceStorage";
import { analysisDelay } from "../audio/dsp";
import { microphoneError } from "../audio/input";
import { Score, type Exercise, type Feedback, type Summary } from "../scoring";
import { useMicrophone } from "./useMicrophone";

type View = {
  phase: "idle" | "opening" | "active" | "stopped" | "finished";
  elapsed: number;
  feedback: Record<string, Feedback>;
  latest: string;
  extras: number;
  message: string;
  needsCalibration: boolean;
  result: { summary: Summary; saved: boolean } | null;
};

const initial: View = {
  phase: "idle", elapsed: 0, feedback: {}, latest: "", extras: 0, message: "", needsCalibration: false, result: null,
};

export function useGrading(exercise: Exercise, onComplete: (score: Score) => boolean, onStart: () => void) {
  const [view, setView] = useState<View>(initial);
  const { open, stop: closeMic } = useMicrophone();
  const current = useRef<Score | null>(null);
  const animation = useRef(0);

  const release = useCallback(() => {
    current.current = null;
    cancelAnimationFrame(animation.current);
    closeMic();
  }, [closeMic]);
  useEffect(() => release, [release]);

  const clear = useCallback(() => {
    release();
    setView(initial);
  }, [release]);

  function stop(message = "Đã dừng lượt tập. Bạn có thể bắt đầu lại từ đầu đoạn.") {
    release();
    setView((value) => ({ ...value, phase: "stopped", message }));
  }

  async function start() {
    release();
    setView({ ...initial, phase: "opening" });
    const score = new Score(exercise);
    current.current = score;
    let startAt: number | null = null;
    let offset = 0;
    let badReadings = 0;
    const last = exercise.targets.at(-1);
    const finalDeadline = Math.max(exercise.duration, last ? last.start + last.window : 0);

    try {
      const mic = await open((reading) => {
        if (current.current !== score || startAt === null) return;
        const elapsed = reading.at - startAt - offset / 1000;
        if (reading.kind === "pluck") {
          const latest = score.add(elapsed, reading.hz);
          if (latest) {
            setView((value) => ({ ...value, latest, feedback: { ...score.feedback }, extras: score.extras }));
          }
          return;
        }

        const overloaded = reading.peak >= 0.98 || reading.noise > 0.035;
        badReadings = overloaded ? badReadings + 1 : 0;
        if (badReadings >= 13) {
          stop("Tín hiệu micro bị vỡ tiếng hoặc quá nhiễu. Hãy chỉnh khoảng cách rồi tập lại.");
          return;
        }

        const processed = elapsed - analysisDelay;
        const changed = score.advance(processed);
        if (processed > finalDeadline) {
          const summary = score.summarize();
          const saved = onComplete(score);
          release();
          setView((value) => ({
            ...value, phase: "finished", elapsed: exercise.duration, feedback: { ...score.feedback },
            extras: score.extras, result: { summary, saved },
          }));
        } else if (changed) {
          setView((value) => ({ ...value, feedback: { ...score.feedback } }));
        }
      }, (reason) => {
        if (current.current === score) stop(reason);
      });
      if (!mic || current.current !== score) return;
      const calibration = getCalibration(mic.key);
      if (!calibration) {
        release();
        setView({
          ...initial, needsCalibration: true,
          message: "Hiệu chỉnh micro đang dùng rồi bấm Tập với micro.",
        });
        return;
      }
      offset = calibration.offset;
      onStart();
      const firstNote = mic.context.currentTime + exercise.countIn + 0.12;
      startAt = firstNote;
      setView({ ...initial, phase: "active", elapsed: -exercise.countIn });
      const tick = () => {
        if (current.current !== score) return;
        const elapsed = Math.max(-exercise.countIn, Math.min(mic.context.currentTime - firstNote, exercise.duration));
        setView((value) => ({ ...value, elapsed }));
        animation.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (error) {
      if (current.current !== score) return;
      release();
      setView({ ...initial, message: microphoneError(error) });
    }
  }

  return { view, clear, start, stop };
}
