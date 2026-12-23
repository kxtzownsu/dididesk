import { latencyMs } from "./clock.ts";
import { type ProbeReport, spread } from "./report.ts";
import { decodeRow } from "./row.ts";

export type Sample = {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  displayedAt: number;
  presentedFrames: number;
  costMs: number;
};

export type LastFrame = { frame: number; capturedAt: number };

export class Recorder {
  private readonly latencies: number[] = [];
  private readonly costs: number[] = [];
  private invalid = 0;
  private repeated = 0;
  private missedCallbacks = 0;
  private presentedFrames: number | null = null;
  private firstPresented = 0;
  private firstCode: number | null = null;
  private first: number | null = null;
  private latest = 0;
  private smallest = { width: Number.POSITIVE_INFINITY, height: Number.POSITIVE_INFINITY };
  last: LastFrame | null = null;

  add(sample: Sample): void {
    this.costs.push(sample.costMs);
    if (sample.width < this.smallest.width) {
      this.smallest = { width: sample.width, height: sample.height };
    }
    if (this.presentedFrames === null) {
      this.firstPresented = sample.presentedFrames;
    } else {
      this.missedCallbacks += Math.max(0, sample.presentedFrames - this.presentedFrames - 1);
    }
    this.presentedFrames = sample.presentedFrames;
    this.first ??= sample.displayedAt;
    this.latest = sample.displayedAt;

    const code = decodeRow(sample.pixels);
    if (!code) {
      this.invalid += 1;
      return;
    }
    const step = this.last ? (code.frame - this.last.frame) | 0 : 1;
    if (step === 0) {
      this.repeated += 1;
      return;
    }
    this.firstCode ??= code.frame;
    this.last = code;
    this.latencies.push(latencyMs(code.capturedAt, sample.displayedAt));
  }

  report(): ProbeReport {
    const seconds = (this.latest - (this.first ?? this.latest)) / 1000;
    const spent = this.costs.reduce((sum, cost) => sum + cost, 0);
    const painted = (this.presentedFrames ?? 0) - this.firstPresented;
    const scheduled = ((this.last?.frame ?? 0) - (this.firstCode ?? 0)) | 0;
    return {
      ...this.smallest,
      seconds,
      frames: this.latencies.length,
      scheduled,
      painted,
      paintedFps: seconds > 0 ? painted / seconds : 0,
      invalid: this.invalid,
      repeated: this.repeated,
      missedCallbacks: this.missedCallbacks,
      latency: spread(this.latencies),
      cost: { ...spread(this.costs), mainThreadShare: seconds > 0 ? spent / 1000 / seconds : 0 },
    };
  }
}
