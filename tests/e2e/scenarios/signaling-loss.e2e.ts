import { type BrowserContext, expect, type WebSocketRoute } from "@playwright/test";
import {
  expectMovingPicture,
  expectReconnecting,
  expectStatus,
  latestState,
} from "../lib/viewer.ts";
import { test } from "./lab.ts";
import { connectAndWatch, pairedSession } from "./session.ts";

async function interceptSignaling(context: BrowserContext) {
  const open: [WebSocketRoute, WebSocketRoute][] = [];
  await context.routeWebSocket(/\/api\/signal\//, (viewerSide) => {
    const serverSide = viewerSide.connectToServer();
    viewerSide.onMessage((data) => serverSide.send(data));
    serverSide.onMessage((data) => viewerSide.send(data));
    open.push([viewerSide, serverSide]);
  });
  return {
    async drop() {
      const dropped = open.splice(0);
      const drop = { code: 4999, reason: "dropped by the test" };
      await Promise.all(dropped.flat().map((side) => side.close(drop)));
      return dropped.length;
    },
  };
}

test("returns to a working picture after the signaling socket drops", async ({ lab }) => {
  test.setTimeout(60_000);
  const relay = await lab.relay("relay");
  const cloudflare = await lab.cloudflare(relay);
  const server = await lab.server({ routes: ["cloudflare", "direct"], cloudflare });
  const { viewer, machine } = await pairedSession(lab, server);
  const signaling = await interceptSignaling(viewer.context);
  await connectAndWatch(viewer, machine);

  expect(await signaling.drop()).toBeGreaterThan(0);

  await expect.poll(() => cloudflare.revoked()).toBeGreaterThan(0);
  await expectReconnecting(viewer.page);
  await expectStatus(viewer.page, "connected", 30_000);
  await expectMovingPicture(viewer.page);
  expect(await latestState(viewer.page)).toMatchObject({ route: "cloudflare", relayed: true });
});
