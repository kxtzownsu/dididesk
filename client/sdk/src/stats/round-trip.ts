const MAX_OUTSTANDING = 10;

export class RoundTrip {
  private readonly outstanding = new Map<number, number>();
  private nextId = 1;
  private latest: number | null = null;

  get milliseconds(): number | null {
    return this.latest;
  }

  start(): { id: number; time: number } {
    const ping = { id: this.nextId, time: performance.now() };
    this.nextId += 1;
    this.outstanding.set(ping.id, ping.time);
    this.outstanding.delete(ping.id - MAX_OUTSTANDING);
    return ping;
  }

  finish(id: number): void {
    const startedAt = this.outstanding.get(id);
    if (startedAt === undefined) return;
    this.outstanding.delete(id);
    this.latest = performance.now() - startedAt;
  }
}
