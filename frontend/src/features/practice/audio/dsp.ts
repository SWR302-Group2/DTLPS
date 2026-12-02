// An onset frame can be published after the following pitch window has been captured.
export const analysisDelay = 0.105;

export type Meter = { kind: "meter"; at: number; rms: number; peak: number; noise: number };
type PluckSamples = { kind: "pluck"; at: number; samples: Float32Array; rate: number };
export type DetectorReading = Meter | PluckSamples;
type Pending = { at: number; samples: Float32Array; written: number; nextFrame: number };

export class PluckDetector {
  private readonly rate: number;
  private readonly stride: number;
  private readonly window: number;
  private sum = 0;
  private difference = 0;
  private previous = 0;
  private count = 0;
  private windows = 0;
  private peak = 0;
  private level = 0;
  private envelope = 0;
  private brightness = 0;
  private noise = 0.002;
  private lastOnset = -Infinity;
  private pending: Pending | null = null;

  constructor(rate: number) {
    this.rate = rate;
    this.stride = Math.max(1, Math.round(rate / 12_000));
    this.window = Math.round(rate * 0.008);
  }

  read(samples: Float32Array, frame: number, publish: (reading: DetectorReading) => void) {
    for (let index = 0; index < samples.length; index += 1) {
      const value = samples[index];
      const position = frame + index;
      const pending = this.pending;
      if (pending && position >= pending.nextFrame) {
        pending.samples[pending.written++] = value;
        pending.nextFrame += this.stride;
        if (pending.written === pending.samples.length) {
          publish({ kind: "pluck", at: pending.at, samples: pending.samples, rate: this.rate / this.stride });
          this.pending = null;
        }
      }

      this.sum += value * value;
      const difference = value - this.previous;
      this.difference += difference * difference;
      this.previous = value;
      this.peak = Math.max(this.peak, Math.abs(value));
      this.count += 1;
      if (this.count === this.window) this.observe(position + 1, publish);
    }
  }

  private observe(frame: number, publish: (reading: DetectorReading) => void) {
    const rms = Math.sqrt(this.sum / this.window);
    const bright = Math.sqrt(this.difference / this.window);
    const at = (frame - this.window) / this.rate;
    this.windows += 1;
    const warm = this.windows > 16;
    const attack = rms > this.envelope * 1.65 || (rms > this.envelope * 1.18 && bright > this.brightness * 2.25);
    if (warm && attack && rms > Math.max(0.007, this.noise * 3.5) && at - this.lastOnset > 0.14 && !this.pending) {
      this.lastOnset = at;
      this.pending = {
        at,
        samples: new Float32Array(Math.round(this.rate / this.stride * 0.064)),
        written: 0,
        nextFrame: frame + Math.round(this.rate * 0.012),
      };
    }
    if (!warm || rms < this.noise * 1.8) this.noise += (rms - this.noise) * 0.13;
    this.envelope += (rms - this.envelope) * 0.27;
    this.brightness += (bright - this.brightness) * 0.27;
    this.level = Math.max(rms, this.level);
    this.sum = 0;
    this.difference = 0;
    this.count = 0;

    if (this.windows % 6 === 0) {
      publish({ kind: "meter", at: frame / this.rate, rms: this.level, peak: this.peak, noise: this.noise });
      this.level = 0;
      this.peak = 0;
    }
  }
}

export function estimatePitch(samples: Float32Array, rate: number): number | null {
  const minimum = Math.max(2, Math.floor(rate / 1450));
  const maximum = Math.min(Math.ceil(rate / 82), Math.floor(samples.length / 2) - 1);
  if (maximum <= minimum) return null;
  const scores = new Float32Array(maximum + 1);
  scores[0] = 1;
  let cumulative = 0;
  for (let lag = 1; lag <= maximum; lag += 1) {
    let difference = 0;
    for (let index = 0; index < samples.length - maximum; index += 1) {
      const delta = samples[index] - samples[index + lag];
      difference += delta * delta;
    }
    cumulative += difference;
    scores[lag] = cumulative > 0 ? difference * lag / cumulative : 1;
  }
  for (let lag = minimum; lag < maximum; lag += 1) {
    if (scores[lag] >= 0.17) continue;
    while (lag < maximum - 1 && scores[lag + 1] < scores[lag]) lag += 1;
    const [left, center, right] = [scores[lag - 1], scores[lag], scores[lag + 1]];
    const curvature = left - 2 * center + right;
    const correction = curvature > 0 ? Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curvature))) : 0;
    return rate / (lag + correction);
  }
  return null;
}
