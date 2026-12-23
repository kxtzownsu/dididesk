import { expect } from "@playwright/test";
import { expectMovingPicture, expectStatus, viewerLog } from "../lib/viewer.ts";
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

  const seen = (await viewerLog(viewer.page)).states.length;
  await host.crash();
  await host.start();

  const statuses = async () =>
    (await viewerLog(viewer.page)).states.slice(seen).map(({ status }) => status);
  await expect.poll(statuses, { timeout: 20_000 }).toContain("reconnecting");
  await expect.poll(async () => (await statuses()).at(-1), { timeout: 30_000 }).toBe("connected");
  await expectMovingPicture(viewer.page);
});
