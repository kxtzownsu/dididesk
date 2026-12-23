import { DidideskError } from "../errors.ts";

type TunableReceiver = RTCRtpReceiver & { playoutDelayHint?: number };

const GESTURES = ["pointerdown", "keydown"] as const;

function minimizeDelay(receiver: TunableReceiver): void {
  if ("jitterBufferTarget" in receiver) receiver.jitterBufferTarget = 0;
  if ("playoutDelayHint" in receiver) receiver.playoutDelayHint = 0;
}

export class Playback {
  private readonly lifetime = new AbortController();
  private stream: MediaStream | null = null;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly report: (error: DidideskError) => void,
  ) {
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
  }

  show(receiver: RTCRtpReceiver): void {
    minimizeDelay(receiver);
    this.stream = new MediaStream([receiver.track]);
    this.video.srcObject = this.stream;
    this.play(this.stream);
  }

  dispose(): void {
    this.lifetime.abort();
    if (this.stream && this.video.srcObject === this.stream) this.video.srcObject = null;
    this.stream = null;
  }

  private play(stream: MediaStream): void {
    this.video.play().catch((cause: unknown) => {
      if (this.stream !== stream) return;
      this.report(
        new DidideskError("playback-blocked", "The browser did not start the video", { cause }),
      );
      this.playOnGesture(stream);
    });
  }

  private playOnGesture(stream: MediaStream): void {
    const gesture = new AbortController();
    const signal = AbortSignal.any([gesture.signal, this.lifetime.signal]);
    const retry = () => {
      gesture.abort();
      if (this.stream === stream) this.play(stream);
    };
    for (const name of GESTURES) {
      this.video.ownerDocument.addEventListener(name, retry, { signal, capture: true });
    }
  }
}
