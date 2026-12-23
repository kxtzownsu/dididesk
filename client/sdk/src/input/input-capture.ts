import type { OpenDeskError } from "../errors.ts";
import { contentBox, type Size } from "./content-box.ts";
import { KeyboardLock } from "./keyboard-lock.ts";
import { KeyboardTracker } from "./keyboard.ts";
import { PointerTracker } from "./pointer.ts";
import type { InputSink } from "./sink.ts";
import { wheelPixels } from "./wheel.ts";

const POINTER_EVENTS = ["pointerdown", "pointermove", "pointerup"] as const;
const BROWSER_ACTIONS = ["mousedown", "mouseup", "auxclick", "contextmenu", "dragstart"] as const;

export type InputCaptureOptions = {
  surface: HTMLElement;
  video: HTMLVideoElement;
  sink: InputSink;
  display: () => Size | null;
  report: (error: OpenDeskError) => void;
};

export class InputCapture {
  private readonly lifetime = new AbortController();
  private readonly pointer: PointerTracker;
  private readonly keyboard: KeyboardTracker;
  private readonly keyboardLock: KeyboardLock;

  constructor(private readonly options: InputCaptureOptions) {
    const { surface, video, sink, display, report } = options;
    this.pointer = new PointerTracker(surface, sink, () => contentBox(video, display()));
    this.keyboard = new KeyboardTracker(sink);
    this.keyboardLock = new KeyboardLock(surface, report);
    this.listenToSurface();
    this.listenToPage();
    this.keyboardLock.sync();
  }

  dispose(): void {
    if (this.lifetime.signal.aborted) return;
    this.lifetime.abort();
    this.release();
    this.pointer.dispose();
    this.keyboardLock.unlock();
  }

  private listenToSurface(): void {
    const { surface } = this.options;
    const { signal } = this.lifetime;
    surface.addEventListener(
      "pointerdown",
      (event) => {
        surface.focus({ preventScroll: true });
        this.keyboard.releaseLostModifiers(event);
      },
      { signal },
    );
    for (const name of POINTER_EVENTS) {
      surface.addEventListener(name, (event) => this.pointer.track(event), { signal });
    }
    for (const name of BROWSER_ACTIONS) {
      surface.addEventListener(name, (event) => event.preventDefault(), { signal });
    }
    const release = () => this.release();
    surface.addEventListener("lostpointercapture", () => this.pointer.releaseUnlessLocked(), {
      signal,
    });
    surface.addEventListener("pointercancel", release, { signal });
    surface.addEventListener("blur", release, { signal });
    surface.addEventListener("keydown", (event) => this.keyboard.track(event), { signal });
    surface.addEventListener("keyup", (event) => this.keyboard.track(event), { signal });
    surface.addEventListener("wheel", (event) => this.scroll(event), { signal, passive: false });
  }

  private listenToPage(): void {
    const { ownerDocument } = this.options.surface;
    const { signal } = this.lifetime;
    ownerDocument.defaultView?.addEventListener("blur", () => this.release(), { signal });
    ownerDocument.addEventListener(
      "visibilitychange",
      () => {
        if (ownerDocument.hidden) this.release();
      },
      { signal },
    );
    ownerDocument.addEventListener("pointerlockchange", () => this.pointer.releaseUnlessLocked(), {
      signal,
    });
    ownerDocument.addEventListener("fullscreenchange", () => this.keyboardLock.sync(), { signal });
  }

  private scroll(event: WheelEvent): void {
    event.preventDefault();
    const { video, sink } = this.options;
    const { width, height } = video.getBoundingClientRect();
    const { dx, dy } = wheelPixels(event, { width, height });
    if (dx !== 0 || dy !== 0) sink.sendControl({ type: "wheel", dx, dy });
  }

  private release(): void {
    const isHolding = this.pointer.isHolding || this.keyboard.isHolding;
    this.pointer.forgetHeld();
    this.keyboard.forgetHeld();
    if (isHolding) this.options.sink.sendControl({ type: "release" });
  }
}
