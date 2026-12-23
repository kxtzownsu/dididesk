export class FramePacer {
  private frame: number | null = null;
  private isPending = false;

  constructor(private readonly flush: () => void) {}

  request(): void {
    if (this.frame !== null) {
      this.isPending = true;
      return;
    }
    this.flush();
    this.waitForFrame();
  }

  flushPending(): void {
    if (!this.isPending) return;
    this.isPending = false;
    this.flush();
  }

  discardPending(): void {
    this.isPending = false;
  }

  cancel(): void {
    this.isPending = false;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private waitForFrame(): void {
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      if (!this.isPending) return;
      this.isPending = false;
      this.flush();
      this.waitForFrame();
    });
  }
}
