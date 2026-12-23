import type { Clock } from "../support/clock.ts";

const WINDOW_MS = 10_000;
export const MAX_MESSAGES_PER_WINDOW = 200;
export const MAX_BYTES_PER_WINDOW = 1_048_576;

type Window = { startedAt: number; messages: number; bytes: number };

export class MessageBudget {
  readonly #clock: Clock;
  readonly #windows = new Map<string, Window>();

  constructor(clock: Clock) {
    this.#clock = clock;
  }

  spend(peerId: string, bytes: number): boolean {
    const now = this.#clock.now().getTime();
    const current = this.#windows.get(peerId);
    const window =
      current && now - current.startedAt < WINDOW_MS
        ? current
        : { startedAt: now, messages: 0, bytes: 0 };
    window.messages += 1;
    window.bytes += bytes;
    this.#windows.set(peerId, window);
    return window.messages <= MAX_MESSAGES_PER_WINDOW && window.bytes <= MAX_BYTES_PER_WINDOW;
  }

  forget(peerId: string): void {
    this.#windows.delete(peerId);
  }
}
