const RECENT_MS = 100;
const SLOWDOWN_MS = 325;
const LONGEST_STEP_MS = 50;
const SLOWEST_SPEED = 0.05;

type Movement = { dx: number; dy: number; time: number };

export class Glide {
  private movements: Movement[] = [];
  private frame: number | null = null;

  constructor(private readonly move: (dx: number, dy: number) => void) {}

  follow(dx: number, dy: number, time: number): void {
    this.movements = this.recentAt(time);
    this.movements.push({ dx, dy, time });
    this.move(dx, dy);
  }

  letGo(time: number): void {
    const recent = this.recentAt(time);
    this.movements = [];
    const speed = (axis: "dx" | "dy") =>
      recent.reduce((total, movement) => total + movement[axis], 0) / RECENT_MS;
    this.coast(speed("dx"), speed("dy"), time);
  }

  stop(): boolean {
    this.movements = [];
    if (this.frame === null) return false;
    cancelAnimationFrame(this.frame);
    this.frame = null;
    return true;
  }

  private recentAt(time: number): Movement[] {
    return this.movements.filter((movement) => time - movement.time < RECENT_MS);
  }

  private coast(speedX: number, speedY: number, since: number): void {
    this.frame = null;
    if (Math.hypot(speedX, speedY) < SLOWEST_SPEED) return;
    this.frame = requestAnimationFrame((now) => {
      const elapsed = Math.min(Math.max(now - since, 0), LONGEST_STEP_MS);
      const kept = Math.exp(-elapsed / SLOWDOWN_MS);
      const reach = SLOWDOWN_MS * (1 - kept);
      this.move(speedX * reach, speedY * reach);
      this.coast(speedX * kept, speedY * kept, now);
    });
  }
}
