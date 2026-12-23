import { expect } from "@playwright/test";
import { expectMovingPicture, expectReconnecting, expectStatus } from "../lib/viewer.ts";
import { test } from "./lab.ts";
import { connectAndWatch, pairedSession } from "./session.ts";

test("after a graceful host restart the session is closed and a new one works", async ({ lab }) => {
  const server = await lab.server({ routes: ["direct"] });
  const { host, viewer, machine } = await pairedSession(lab, server);
  await connectAndWatch(viewer, machine);

  await host.stop();
  expect(await expectStatus(viewer.page, "closed")).toMatchObject({ reason: "host-stopped" });
  await host.start();

  await connectAndWatch(viewer, machine);
});

test("reconnects by itself when the host crashes and comes back", async ({ lab }) => {
  test.setTimeout(60_000);
  const server = await lab.server({ routes: ["direct"] });
  const { host, viewer, machine } = await pairedSession(lab, server);
  await connectAndWatch(viewer, machine);

  await host.crash();
  await host.start();

  await expectReconnecting(viewer.page);
  await expectStatus(viewer.page, "connected", 30_000);
  await expectMovingPicture(viewer.page);
});
