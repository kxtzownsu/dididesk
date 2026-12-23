import { expect } from "@playwright/test";
import { disconnectSessions } from "../lib/account.ts";
import { expectStatus } from "../lib/viewer.ts";
import { expectHostToEndTheSession, ignoreServerClose } from "./deaf-viewer.ts";
import { test } from "./lab.ts";
import { connectAndWatch, pairedSession } from "./session.ts";

test("ending all sessions drops a direct connection and the viewer can connect again", async ({
  lab,
}) => {
  const server = await lab.server({ routes: ["direct"] });
  const { viewer, machine } = await pairedSession(lab, server);
  await connectAndWatch(viewer, machine);

  await disconnectSessions(viewer.page, server.origin, machine.machineId);

  expect(await expectStatus(viewer.page, "closed", 2000)).toMatchObject({
    reason: "access-removed",
  });
  await connectAndWatch(viewer, machine);
});

test("ending all sessions is enforced by the host, not by the viewer", async ({ lab }) => {
  const server = await lab.server({ routes: ["direct"] });
  const { host, viewer, machine } = await pairedSession(lab, server);
  await ignoreServerClose(viewer.context);
  await connectAndWatch(viewer, machine);

  await expectHostToEndTheSession(host, () =>
    disconnectSessions(viewer.page, server.origin, machine.machineId),
  );
});
