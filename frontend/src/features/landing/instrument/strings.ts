import { notePitch } from "@/features/songs/notation";

export const stringCount = 16;
export const stringEnd = 3.87;
export const pluckRatio = 0.44;

export function noteRevealAt(index: number) {
  return 0.1 + index * 0.145;
}

export function bridgeX(index: number) {
  const t = index / (stringCount - 1);
  return -1.52 + 3.03 * t + 0.18 * Math.sin(t * Math.PI);
}

// The guide shows the middle register of the app's reference tuning.
export const referenceStrings = ([1, 2, 3, 4, 5] as const).map((degree) => ({
  ...notePitch(degree, 0, "dan-tranh"), index: degree + 4,
}));
