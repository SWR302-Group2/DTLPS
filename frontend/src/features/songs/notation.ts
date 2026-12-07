export const noteNames = ["Hò", "Xự", "Xang", "Xê", "Cống"] as const;
const intervals = [0, 2, 5, 7, 9] as const;
const pitchNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

export type Degree = 1 | 2 | 3 | 4 | 5;
export type Octave = -1 | 0 | 1;
export type Speed = 0.75 | 1;

export const instruments = {
  "dan-tranh": { name: "Đàn tranh", rootMidi: 60, acceptsMicrophone: true },
  "co-tranh": { name: "Cổ tranh", rootMidi: 57, acceptsMicrophone: false },
} as const;
export type InstrumentId = keyof typeof instruments;

export type Note = {
  id: string;
  bar: number;
  beat: number;
  length: number;
  degree: Degree | 0;
  octave: Octave;
};

export type Section = { id: string; name: string; firstBar: number; lastBar: number };
export type Song = {
  id: string;
  version: number;
  title: string;
  focus: string;
  description: string;
  bpm: number;
  beatsPerBar: 2 | 4;
  graded?: boolean;
  measures: readonly (readonly Note[])[];
  sections: readonly Section[];
};

export function notePitch(degree: Degree, octave: Octave, instrument: InstrumentId) {
  const midi = instruments[instrument].rootMidi + intervals[degree - 1] + octave * 12;
  return {
    name: noteNames[degree - 1],
    pitch: `${pitchNames[midi % 12]}${Math.floor(midi / 12) - 1}`,
    hz: 440 * 2 ** ((midi - 69) / 12),
  };
}
