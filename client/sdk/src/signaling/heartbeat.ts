export class Heartbeat {
  private readonly timer: ReturnType<typeof setInterval>;
  private isWaiting = false;

  constructor(
    intervalMs: number,
    private readonly ping: () => void,
    private readonly silent: () => void,
  ) {
    this.timer = setInterval(() => this.beat(), intervalMs);
  }

  heard(): void {
    this.isWaiting = false;
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private beat(): void {
    if (this.isWaiting) {
      this.silent();
      return;
    }
    this.isWaiting = true;
    this.ping();
  }
}
