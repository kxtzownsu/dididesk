import type { DidideskError } from "../errors.ts";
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
  report: (error: DidideskError) => void;
};

function prepareSurface(surface: HTMLElement): () => void {
  const { touchAction } = surface.style;
  const needsTabIndex = surface.tabIndex < 0 && !surface.hasAttribute("tabindex");
  surface.style.touchAction = "none";
  if (needsTabIndex) surface.tabIndex = 0;
  return () => {
    surface.style.touchAction = touchAction;
    if (needsTabIndex) surface.removeAttribute("tabindex");
  };
}

export class InputCapture {
  private readonly lifetime = new AbortController();
  private readonly pointer: PointerTracker;
  private readonly keyboard: KeyboardTracker;
  private readonly keyboardLock: KeyboardLock;
  private readonly restoreSurface: () => void;

  constructor(private readonly options: InputCaptureOptions) {
    const { surface, video, sink, display, report } = options;
    this.pointer = new PointerTracker(surface, sink, () => contentBox(video, display()));
    this.keyboard = new KeyboardTracker(sink);
    this.keyboardLock = new KeyboardLock(surface, report);
    this.restoreSurface = prepareSurface(surface);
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
    this.restoreSurface();
  }

  private listenToSurface(): void {
    const { surface } = this.options;
    const { signal } = this.lifetime;
    for (const name of POINTER_EVENTS) {
      surface.addEventListener(name, (event) => this.pointer.track(event), { signal });
    }
    for (const name of BROWSER_ACTIONS) {
      surface.addEventListener(name, (event) => event.preventDefault(), { signal });
    }
    const release = () => this.release();
    surface.addEventListener("pointerdown", () => surface.focus({ preventScroll: true }), {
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
