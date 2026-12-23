import { type BrowserContext, expect } from "@playwright/test";
import type { Host } from "../lib/host.ts";

export async function ignoreServerClose(context: BrowserContext): Promise<void> {
  await context.routeWebSocket(/\/api\/signal\//, (viewerSide) => {
    const serverSide = viewerSide.connectToServer();
    viewerSide.onMessage((data) => serverSide.send(data));
    serverSide.onMessage((data) => viewerSide.send(data));
    serverSide.onClose(() => {});
  });
}

export async function expectHostToEndTheSession(
  host: Host,
  end: () => Promise<void>,
): Promise<void> {
  expect(host.statuses().at(-1)).toBe("connected");
  const earlier = host.statuses().length;
  await end();
  const since = () => host.statuses().slice(earlier);
  await expect.poll(since, { timeout: 2000 }).not.toHaveLength(0);
  expect(since()[0]).not.toBe("connected");
}
