import { type ChildProcess, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { test as base, expect, type Page } from "@playwright/test";
import type { Snapshot } from "./page/main.ts";

async function startServer(): Promise<{ url: string; process: ChildProcess }> {
  const script = fileURLToPath(new URL("server.ts", import.meta.url));
  const child = spawn("bun", [script], { stdio: ["ignore", "pipe", "inherit"] });
  for await (const line of createInterface({ input: child.stdout })) {
    const [, url] = /^listening (\S+)$/.exec(line) ?? [];
    if (url) return { url, process: child };
  }
  throw new Error("the test server stopped before it was listening");
}

export class Desk {
  constructor(
    readonly page: Page,
    private readonly serverUrl: string,
  ) {}

  async open(): Promise<void> {
    await this.page.goto(this.serverUrl);
    await this.page.waitForFunction(() => "harness" in window);
  }

  async start(serverPath = "/", permissions: ("view" | "control")[] = ["view", "control"]) {
    await this.open();
    await this.connect(serverPath, permissions);
  }

  async connect(serverPath = "/", permissions: ("view" | "control")[] = ["view", "control"]) {
    await this.page.evaluate(([path, granted]) => window.harness.start(path, granted), [
      serverPath,
      permissions,
    ] as const satisfies readonly [string, ("view" | "control")[]]);
  }

  read(): Promise<Snapshot> {
    return this.page.evaluate(() => window.harness.read());
  }

  async colorAt(x: number, y: number): Promise<"cursor" | "picture" | "other"> {
    const shot = await this.page.screenshot({ clip: { x, y, width: 1, height: 1 } });
    const [red, blue] = await this.page.evaluate(
      async (bytes) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
        const context = new OffscreenCanvas(1, 1).getContext("2d");
        context?.drawImage(bitmap, 0, 0);
        const data = context?.getImageData(0, 0, 1, 1).data;
        return [data?.[0] ?? 0, data?.[2] ?? 0] as const;
      },
      [...shot],
    );
    if (blue > 150 && red < 90) return "cursor";
    return red > 150 && blue < 90 ? "picture" : "other";
  }

  async reaches(status: string): Promise<void> {
    await expect
      .poll(async () => (await this.read()).state.status, { timeout: 15_000 })
      .toBe(status);
  }

  async plays(): Promise<void> {
    await this.reaches("connected");
    const { time } = (await this.read()).video;
    await expect
      .poll(async () => (await this.read()).video.time, { timeout: 15_000 })
      .toBeGreaterThan(time + 0.3);
  }
}

export const test = base.extend<{ desk: Desk }, { serverUrl: string }>({
  serverUrl: [
    async ({ browserName: _browserName }, use) => {
      const server = await startServer();
      await use(server.url);
      server.process.kill();
    },
    { scope: "worker" },
  ],
  desk: async ({ page, serverUrl }, use) => {
    await use(new Desk(page, serverUrl));
  },
});

export { expect };
