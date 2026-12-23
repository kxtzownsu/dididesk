import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { StartServer } from "@opendesk/server/contract";
import { startServer } from "../../src/server.ts";
import { readSettings } from "../../src/settings.ts";

export const DASHBOARD_FIXTURE = join(
  dirname(Bun.resolveSync("@opendesk/server/contract", import.meta.dir)),
  "dashboard",
);

export function temporaryFolder(): Promise<string> {
  return mkdtemp(join(tmpdir(), "opendesk-selfhost-"));
}

export const startSelfhostServer: StartServer = async (environment) => {
  const data = await temporaryFolder();
  const server = await startServer(
    readSettings({
      ...environment,
      HOST: "127.0.0.1",
      PORT: "0",
      OPENDESK_DATABASE: join(data, "opendesk.sqlite"),
      OPENDESK_DASHBOARD_DIR: DASHBOARD_FIXTURE,
      OPENDESK_TRUSTED_PROXIES: "127.0.0.1",
    }),
  );
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    clientHeaders: (address) => ({ "x-forwarded-for": address }),
    async stop() {
      await server.stop();
      await rm(data, { recursive: true });
    },
  };
};
