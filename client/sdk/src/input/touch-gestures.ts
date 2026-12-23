import type { Point } from "./content-box.ts";
import { Glide } from "./glide.ts";
import type { PictureZoom } from "./picture-zoom.ts";
import type { PointerTracker } from "./pointer.ts";

const LEFT = 1;
const RIGHT = 2;
const NOTHING = 0;
const STEADY_PX = 10;
const HOLD_MS = 500;
const DOUBLE_TAP_MS = 400;
const DOUBLE_TAP_PX = 24;

type Gesture = "none" | "press" | "hold" | "drag" | "scroll" | "pinch" | "ignored";

export type TouchGesturesOptions = {
  pointer: PointerTracker;
  zoom: PictureZoom;
  scroll: (dx: number, dy: number) => void;
};

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export class TouchGestures {
  private readonly fingers = new Map<number, Point>();
  private readonly glide: Glide;
  private gesture: Gesture = "none";
  private start: Point = { x: 0, y: 0 };
  private isStoppingGlide = false;
  private lastTap: { at: Point; time: number } | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: TouchGesturesOptions) {
    this.glide = new Glide((dx, dy) => {
      options.pointer.moveTo(this.start);
      options.scroll(dx, dy);
    });
  }

  track(event: PointerEvent): void {
    const { pointerId, timeStamp } = event;
    const at = { x: event.clientX, y: event.clientY };
    if (event.type === "pointerdown") this.touch(pointerId, at);
    if (event.type === "pointermove") this.slide(pointerId, at, timeStamp);
    if (event.type === "pointerup") this.lift(pointerId, at, timeStamp);
  }

  stopGliding(): void {
    this.glide.stop();
  }

  cancel(): void {
    clearTimeout(this.holdTimer);
    this.drop();
    this.glide.stop();
    this.fingers.clear();
    this.gesture = "none";
  }

  private touch(id: number, at: Point): void {
    this.fingers.set(id, at);
    clearTimeout(this.holdTimer);
    if (this.fingers.size === 1) {
      this.isStoppingGlide = this.glide.stop();
      this.start = at;
      this.gesture = "press";
      this.holdTimer = setTimeout(() => {
        this.gesture = "hold";
        if ("vibrate" in navigator) navigator.vibrate(10);
      }, HOLD_MS);
      return;
    }
    this.drop();
    this.glide.stop();
    this.gesture = this.fingers.size === 2 ? "pinch" : "ignored";
  }

  private slide(id: number, at: Point, time: number): void {
    const previous = this.fingers.get(id);
    if (!previous) return;
    const before = [...this.fingers.values()];
    this.fingers.set(id, at);
    if (this.gesture === "press" || this.gesture === "hold") this.beginMoving(at);
    if (this.gesture === "drag") this.options.pointer.moveTo(at);
    if (this.gesture === "scroll") {
      this.glide.follow(previous.x - at.x, previous.y - at.y, time);
    }
    if (this.gesture === "pinch") this.pinch(before);
  }

  private beginMoving(at: Point): void {
    if (distance(this.start, at) <= STEADY_PX) return;
    clearTimeout(this.holdTimer);
    if (this.gesture === "press") {
      this.gesture = "scroll";
      return;
    }
    this.gesture = "drag";
    this.options.pointer.hold(LEFT, this.start);
  }

  private pinch([a, b]: Point[]): void {
    const [c, d] = this.fingers.values();
    if (a && b && c && d) this.options.zoom.pinch([a, b], [c, d]);
  }

  private lift(id: number, at: Point, time: number): void {
    if (!this.fingers.delete(id)) return;
    clearTimeout(this.holdTimer);
    if (this.gesture === "press" && !this.isStoppingGlide) this.tap(time);
    if (this.gesture === "hold") this.click(RIGHT, this.start);
    if (this.gesture === "drag") this.options.pointer.hold(NOTHING, at);
    if (this.gesture === "scroll") this.glide.letGo(time);
    this.gesture = this.fingers.size > 0 ? "ignored" : "none";
  }

  private tap(time: number): void {
    const previous = this.lastTap;
    const isDouble =
      previous !== null &&
      time - previous.time <= DOUBLE_TAP_MS &&
      distance(previous.at, this.start) <= DOUBLE_TAP_PX;
    const at = isDouble ? previous.at : this.start;
    this.lastTap = { at, time };
    this.click(LEFT, at);
  }

  private drop(): void {
    if (this.gesture === "drag") this.options.pointer.hold(NOTHING);
  }

  private click(button: number, at: Point): void {
    this.options.pointer.hold(button, at);
    this.options.pointer.hold(NOTHING, at);
  }
}
