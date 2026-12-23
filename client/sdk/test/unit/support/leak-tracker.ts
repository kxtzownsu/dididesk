import { defineValue } from "./page.ts";

type AddListener = EventTarget["addEventListener"];
type Timers = Pick<typeof globalThis, "setTimeout" | "setInterval" | "clearTimeout">;

function ownerOf(target: object, name: string): object {
  if (Object.hasOwn(target, name)) return target;
  const prototype: unknown = Object.getPrototypeOf(target);
  if (typeof prototype !== "object" || !prototype) throw new Error(`nothing defines ${name}`);
  return ownerOf(prototype, name);
}

export class LeakTracker {
  readonly listeners = new Set<{ type: string }>();
  readonly timers = new Set<unknown>();
  private readonly restores: (() => void)[] = [];

  constructor(targets: object[]) {
    const owners = new Set(targets.map((target) => ownerOf(target, "addEventListener")));
    for (const owner of owners) this.watchListeners(owner);
    this.watchTimers();
  }

  restore(): void {
    for (const restore of this.restores) restore();
  }

  private replace(owner: object, name: string, value: unknown): void {
    const original: unknown = Reflect.get(owner, name);
    defineValue(owner, name, value);
    this.restores.push(() => defineValue(owner, name, original));
  }

  private watchListeners(owner: object): void {
    const { listeners } = this;
    const original = Reflect.get(owner, "addEventListener") as AddListener;
    const watched: AddListener = function (this: EventTarget, type, listener, options) {
      if (!(this instanceof AbortSignal)) {
        const registration = { type };
        listeners.add(registration);
        const signal = typeof options === "object" ? options.signal : undefined;
        signal?.addEventListener("abort", () => listeners.delete(registration));
      }
      original.call(this, type, listener, options);
    };
    this.replace(owner, "addEventListener", watched);
  }

  private watchTimers(): void {
    const { timers } = this;
    const { setTimeout, setInterval, clearTimeout }: Timers = globalThis;
    const later = (callback: () => void, delay?: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
      return timer;
    };
    const every = (callback: () => void, delay?: number) => {
      const timer = setInterval(callback, delay);
      timers.add(timer);
      return timer;
    };
    const stop = (timer: Timer) => {
      timers.delete(timer);
      clearTimeout(timer);
    };
    this.replace(globalThis, "setTimeout", later);
    this.replace(globalThis, "setInterval", every);
    this.replace(globalThis, "clearTimeout", stop);
    this.replace(globalThis, "clearInterval", stop);
  }
}
