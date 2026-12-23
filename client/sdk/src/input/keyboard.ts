import type { InputSink } from "./sink.ts";

const MODIFIER = /^(Shift|Control|Alt|Meta)(Left|Right)$/;
const META = /^Meta(Left|Right)$/;
const CAPTURABLE = /^[A-Za-z0-9]{1,32}$/;

function isApple(): boolean {
  return /^(Mac|iP)/.test(navigator.platform);
}

function isCapsLockPress({ type, repeat }: KeyboardEvent): boolean {
  if (repeat) return false;
  return type === "keydown" || isApple();
}

export class KeyboardTracker {
  private readonly held = new Set<string>();

  constructor(private readonly sink: InputSink) {}

  get isHolding(): boolean {
    return this.held.size > 0;
  }

  track(event: KeyboardEvent): void {
    const { code } = event;
    if (!CAPTURABLE.test(code) || code === "Unidentified") return;
    event.preventDefault();
    if (code === "CapsLock") {
      if (isCapsLockPress(event)) this.tap(code);
      return;
    }
    if (event.type === "keyup") {
      if (META.test(code)) this.releaseSwallowedKeys();
      this.release(code);
      return;
    }
    if (event.repeat) {
      if (!MODIFIER.test(code)) this.press(code);
      return;
    }
    this.release(code);
    this.press(code);
  }

  forgetHeld(): void {
    this.held.clear();
  }

  private releaseSwallowedKeys(): void {
    for (const code of [...this.held]) if (!MODIFIER.test(code)) this.release(code);
  }

  private tap(code: string): void {
    this.press(code);
    this.release(code);
  }

  private press(code: string): void {
    this.held.add(code);
    this.sink.sendControl({ type: "key", code, down: true });
  }

  private release(code: string): void {
    if (this.held.delete(code)) this.sink.sendControl({ type: "key", code, down: false });
  }
}
