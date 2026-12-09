import type { InstrumentId, Speed } from "@/features/songs/notation";
import type { Score, Summary } from "@/features/practice/scoring";

const attemptPrefix = "luyen-tranh.attempt.v1.";
const calibrationPrefix = "luyen-tranh.calibration.v1.";
const inputKey = "luyen-tranh.audio-input.v1";

type Calibration = { offset: number; savedAt: number; label: string };
export type Attempt = Summary & {
  id: string;
  songId: string;
  songTitle: string;
  version: number;
  sectionId: string;
  sectionName: string;
  instrument: InstrumentId;
  speed: Speed;
  finishedAt: number;
  ownerId?: string;
  remoteId?: string;
  pendingMeasures?: ReturnType<Score["measureScores"]>;
};

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function write(key: string, value: Attempt | Calibration | string) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function keysWith(prefix: string) {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
}

function isCalibration(value: unknown): value is Calibration {
  if (!value || typeof value !== "object") return false;
  const item = value as Calibration;
  return Number.isInteger(item.offset) && Math.abs(item.offset) <= 250
    && Number.isFinite(item.savedAt) && typeof item.label === "string";
}

export function getCalibration(mic: string) {
  const stored = read(calibrationPrefix + encodeURIComponent(mic));
  return isCalibration(stored) ? stored : null;
}

export function audioInputId() {
  const stored = read(inputKey);
  return typeof stored === "string" ? stored : "";
}

export function saveAudioInput(id: string) {
  return write(inputKey, id);
}

export function latestCalibration(deviceId = audioInputId()): Calibration | null {
  const prefix = calibrationPrefix + (deviceId ? encodeURIComponent(`${deviceId}:`) : "");
  return keysWith(prefix).map(read).filter(isCalibration)
    .sort((left, right) => right.savedAt - left.savedAt)[0] ?? null;
}

export function saveCalibration(mic: string, label: string, offset: number) {
  return write(calibrationPrefix + encodeURIComponent(mic), { label, offset, savedAt: Date.now() });
}

function isAttempt(value: unknown): value is Attempt {
  if (!value || typeof value !== "object") return false;
  const item = value as Attempt;
  return [item.id, item.songId, item.songTitle, item.sectionId, item.sectionName].every((text) => typeof text === "string")
    && (item.instrument === "dan-tranh" || item.instrument === "co-tranh")
    && (item.speed === 0.75 || item.speed === 1)
    && Number.isFinite(item.finishedAt) && Math.abs(item.finishedAt) <= 8.64e15
    && Number.isInteger(item.version) && Number.isInteger(item.total) && item.total > 0
    && [item.rhythmCorrect, item.pitchCorrect, item.missed, item.unclear].every(
      (count) => Number.isInteger(count) && count >= 0 && count <= item.total,
    )
    && Number.isInteger(item.extras) && item.extras >= 0;
}

export function attempts() {
  return keysWith(attemptPrefix).map(read).filter(isAttempt)
    .sort((left, right) => right.finishedAt - left.finishedAt);
}

export function saveAttempt(attempt: Attempt) {
  const saved = write(attemptPrefix + attempt.id, attempt);
  if (saved) window.dispatchEvent(new Event("practice-history-change"));
  return saved;
}

export function percent(correct: number, total: number) {
  return total > 0 ? Math.round(correct / total * 100) : 0;
}
