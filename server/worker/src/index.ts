import { cleanUp, createApp } from "@dididesk/server";
import { scryptPasswords } from "@dididesk/server/passwords";
import { createDurableHub } from "./durable-hub.ts";
import type { WorkerEnvironment } from "./environment.ts";
import { createServices } from "./services.ts";

export { MachineRoom } from "./machine-room.ts";

export default {
  fetch(request, environment) {
    const app = createApp({
      ...createServices(environment),
      hub: createDurableHub(environment),
      passwords: scryptPasswords,
      clientAddress: ({ headers }) => headers.get("cf-connecting-ip") ?? "unknown",
      dashboard: (dashboardRequest) => environment.ASSETS.fetch(dashboardRequest),
    });
    return app.fetch(request);
  },
  async scheduled(controller, environment) {
    const { database } = createServices(environment);
    await cleanUp(database, new Date(controller.scheduledTime));
  },
} satisfies ExportedHandler<WorkerEnvironment>;
