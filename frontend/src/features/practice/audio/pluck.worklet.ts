import { PluckDetector, type DetectorReading } from "./dsp.ts";

declare const sampleRate: number;
declare const currentFrame: number;
declare const AudioWorkletProcessor: new () => { port: MessagePort };
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void;

class PluckProcessor extends AudioWorkletProcessor {
  private readonly detector = new PluckDetector(sampleRate);
  private readonly publish = (reading: DetectorReading) => {
    if (reading.kind === "pluck") this.port.postMessage(reading, [reading.samples.buffer as ArrayBuffer]);
    else this.port.postMessage(reading);
  };

  process(inputs: Float32Array[][]) {
    const channel = inputs[0]?.[0];
    if (channel) this.detector.read(channel, currentFrame, this.publish);
    return true;
  }
}

registerProcessor("luyen-tranh-pluck", PluckProcessor);
