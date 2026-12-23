export type Point = { x: number; y: number };

export class DelayLine<Value> {
  private samples: { value: Value; at: number }[] = [];

  constructor(private readonly delayMs: number) {}

  add(value: Value, at: number): void {
    this.samples.push({ value, at });
  }

  advance(now: number): Value | undefined {
    const due = this.samples.filter(({ at }) => at <= now - this.delayMs);
    this.samples = this.samples.slice(due.length);
    return due.at(-1)?.value;
  }

  get pending(): boolean {
    return this.samples.length > 0;
  }
}
