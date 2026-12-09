import { notePitch, type InstrumentId, type Note, type Section, type Song, type Speed } from "../songs/notation.ts";

export type ExerciseEvent = { note: Note; start: number; duration: number; hz: number | null };
type Target = ExerciseEvent & { hz: number; window: number };

export function makeExercise(song: Song, section: Section, speed: Speed, instrument: InstrumentId) {
  const beatSeconds = 60 / (song.bpm * speed);
  const events: ExerciseEvent[] = song.measures.slice(section.firstBar - 1, section.lastBar).flatMap((bar) =>
    bar.map((note) => ({
      note,
      start: ((note.bar - section.firstBar) * song.beatsPerBar + note.beat) * beatSeconds,
      duration: note.length * beatSeconds,
      hz: note.degree === 0 ? null : notePitch(note.degree, note.octave, instrument).hz,
    })),
  );
  const pitched = events.filter((event): event is ExerciseEvent & { hz: number } => event.hz !== null);
  const targets: Target[] = pitched.map((event, index) => {
    const previous = pitched[index - 1]?.start ?? -Infinity;
    const next = pitched[index + 1]?.start ?? Infinity;
    return { ...event, window: Math.min(0.18, 0.45 * Math.min(event.start - previous, next - event.start)) };
  });
  return {
    events,
    targets,
    beatSeconds,
    countIn: song.beatsPerBar * beatSeconds,
    duration: (section.lastBar - section.firstBar + 1) * song.beatsPerBar * beatSeconds,
  };
}

export type Exercise = ReturnType<typeof makeExercise>;
export type Rhythm = "on" | "early" | "late" | "missed";
export type Pitch = "right" | "sharp" | "flat" | "unclear";
export type Feedback = {
  rhythm: Rhythm;
  pitch: Pitch | null;
  timingMs: number | null;
  cents: number | null;
};

const rhythmLabels: Record<Rhythm, string> = {
  on: "Đúng nhịp",
  early: "Sớm",
  late: "Trễ",
  missed: "Bỏ lỡ",
};
const pitchLabels: Record<Pitch, string> = {
  right: "Đúng nốt",
  sharp: "Cao",
  flat: "Thấp",
  unclear: "Chưa rõ",
};

export function feedbackLabels(feedback: Feedback) {
  const { rhythm, pitch, timingMs, cents } = feedback;
  const rhythmAmount = (rhythm === "early" || rhythm === "late") && timingMs !== null
    ? ` ${Math.round(Math.abs(timingMs))} ms` : "";
  const pitchAmount = (pitch === "sharp" || pitch === "flat") && cents !== null
    ? ` ${Math.round(Math.abs(cents))} cent` : "";
  return { rhythm: rhythmLabels[rhythm] + rhythmAmount, pitch: pitch ? pitchLabels[pitch] + pitchAmount : null };
}

export type Summary = {
  total: number;
  rhythmCorrect: number;
  pitchCorrect: number;
  missed: number;
  unclear: number;
  extras: number;
};

export function centsFrom(hz: number, reference: number) {
  return 1200 * Math.log2(hz / reference);
}

export class Score {
  readonly feedback: Record<string, Feedback> = {};
  extras = 0;
  private readonly extrasByMeasure = new Map<number, number>();
  private readonly exercise: Exercise;

  constructor(exercise: Exercise) {
    this.exercise = exercise;
  }

  add(seconds: number, hz: number | null) {
    if (!Number.isFinite(seconds)) return null;
    const target = this.exercise.targets.find((note) => Math.abs(seconds - note.start) <= note.window);
    if (!target || this.feedback[target.note.id]) {
      if (seconds < 0 || seconds >= this.exercise.duration) return null;
      this.extras += 1;
      const first = this.exercise.events[0].note.bar;
      const bars = this.exercise.events.at(-1)!.note.bar - first + 1;
      const measure = first + Math.min(bars - 1, Math.floor(seconds * bars / this.exercise.duration));
      this.extrasByMeasure.set(measure, (this.extrasByMeasure.get(measure) ?? 0) + 1);
      return "Nốt thừa";
    }
    const timingMs = (seconds - target.start) * 1000;
    const cents = hz !== null && hz > 0 && Number.isFinite(hz) ? centsFrom(hz, target.hz) : null;
    const rhythm = Math.abs(timingMs) <= 100.000001 ? "on" : timingMs < 0 ? "early" : "late";
    const pitch = cents === null ? "unclear" : Math.abs(cents) <= 45.000001 ? "right" : cents > 0 ? "sharp" : "flat";
    this.feedback[target.note.id] = { rhythm, pitch, timingMs, cents };
    return `${rhythmLabels[rhythm]} · ${pitchLabels[pitch]}`;
  }

  advance(processedThrough: number) {
    let changed = false;
    for (const target of this.exercise.targets) {
      if (processedThrough > target.start + target.window && !this.feedback[target.note.id]) {
        this.feedback[target.note.id] = { rhythm: "missed", pitch: null, timingMs: null, cents: null };
        changed = true;
      }
    }
    return changed;
  }

  summarize(): Summary {
    const results = Object.values(this.feedback);
    return {
      total: this.exercise.targets.length,
      rhythmCorrect: results.filter(({ rhythm }) => rhythm === "on").length,
      pitchCorrect: results.filter(({ pitch }) => pitch === "right").length,
      missed: results.filter(({ rhythm }) => rhythm === "missed").length,
      unclear: results.filter(({ pitch }) => pitch === "unclear").length,
      extras: this.extras,
    };
  }

  measureScores() {
    return [...new Set(this.exercise.events.map(({ note }) => note.bar))].map((measure) => {
      const targets = this.exercise.targets.filter(({ note }) => note.bar === measure);
      const results = targets.map(({ note }) => this.feedback[note.id]);
      return {
        measure, targetNoteCount: targets.length,
        onTimeNoteCount: results.filter((item) => item?.rhythm === "on").length,
        earlyNoteCount: results.filter((item) => item?.rhythm === "early").length,
        lateNoteCount: results.filter((item) => item?.rhythm === "late").length,
        missedNoteCount: results.filter((item) => !item || item.rhythm === "missed").length,
        inPitchNoteCount: results.filter((item) => item?.pitch === "right").length,
        highNoteCount: results.filter((item) => item?.pitch === "sharp").length,
        lowNoteCount: results.filter((item) => item?.pitch === "flat").length,
        unclearPitchNoteCount: results.filter((item) => item?.pitch === "unclear").length,
        extraNoteCount: this.extrasByMeasure.get(measure) ?? 0,
      };
    });
  }
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function calculateOffset(onsets: readonly number[], firstBeat: number) {
  const offsets: number[] = [];
  for (let beat = 2; beat < 8; beat += 1) {
    const expected = firstBeat + beat;
    const closest = onsets.reduce<number | null>((best, onset) => {
      const offset = (onset - expected) * 1000;
      return Math.abs(offset) <= 300 && (best === null || Math.abs(offset) < Math.abs(best)) ? offset : best;
    }, null);
    if (closest !== null) offsets.push(closest);
  }
  if (offsets.length < 5) return null;
  const offset = median(offsets);
  if (Math.abs(offset) > 250 || median(offsets.map((value) => Math.abs(value - offset))) > 40) return null;
  return Math.round(offset);
}
