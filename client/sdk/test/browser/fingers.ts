import type { CDPSession, Page } from "@playwright/test";

export type Spot = { x: number; y: number };

const FRAME_SECONDS = 0.016;

export class Fingers {
  private spots: Spot[] = [];
  private seconds = Date.now() / 1000;

  private constructor(private readonly devtools: CDPSession) {}

  static async on(page: Page): Promise<Fingers> {
    return new Fingers(await page.context().newCDPSession(page));
  }

  async put(...spots: Spot[]): Promise<void> {
    this.spots.push(...spots);
    await this.send("touchStart", this.spots);
  }

  async slide(targets: Spot[], steps = 8): Promise<void> {
    const from = this.spots;
    for (let step = 1; step <= steps; step += 1) {
      const progress = step / steps;
      this.spots = targets.map(({ x, y }, finger) => {
        const start = from[finger] ?? { x, y };
        return { x: start.x + (x - start.x) * progress, y: start.y + (y - start.y) * progress };
      });
      await this.send("touchMove", this.spots);
    }
  }

  async lift(): Promise<void> {
    this.spots = [];
    await this.send("touchEnd", []);
  }

  async liftLast(): Promise<void> {
    const id = this.spots.length - 1;
    await this.send("touchEnd", this.spots.slice(id), id);
    this.spots.pop();
  }

  async tap(spot: Spot): Promise<void> {
    await this.put(spot);
    await this.lift();
  }

  rest(seconds: number): void {
    this.seconds += seconds;
  }

  private async send(
    type: "touchStart" | "touchMove" | "touchEnd",
    spots: Spot[],
    firstId = 0,
  ): Promise<void> {
    this.seconds += FRAME_SECONDS;
    await this.devtools.send("Input.dispatchTouchEvent", {
      type,
      timestamp: this.seconds,
      touchPoints: spots.map((spot, index) => ({ ...spot, id: firstId + index })),
    });
  }
}
