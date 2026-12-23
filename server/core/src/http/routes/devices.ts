import { RegisterDeviceRequest } from "@opendesk/protocol";
import { Hono } from "hono";
import type { Auth } from "../../auth/auth.ts";
import { deleteDevice, listDevices, saveDevice } from "../../store/devices.ts";
import { listMachines } from "../../store/machines.ts";
import { requireUser } from "../authentication.ts";
import { readBody } from "../body.ts";
import type { AppDependencies } from "../dependencies.ts";
import type { UserEnvironment } from "../environment.ts";
import { ApiFailure } from "../failure.ts";

export function deviceRoutes(dependencies: AppDependencies, auth: Auth) {
  const { database, hub, clock } = dependencies;
  const routes = new Hono<UserEnvironment>();
  routes.use(requireUser(dependencies, auth));

  routes.get("/", async (context) => {
    return context.json(await listDevices(database, context.get("userId")));
  });

  routes.post("/", async (context) => {
    const request = await readBody(context, RegisterDeviceRequest);
    const createdAt = clock.now().getTime();
    const userId = context.get("userId");
    return context.json(await saveDevice(database, { ...request, userId, createdAt }), 201);
  });

  routes.delete("/:key", async (context) => {
    const userId = context.get("userId");
    const key = context.req.param("key");
    if (!(await deleteDevice(database, userId, key))) {
      throw new ApiFailure("not-found", "no such device");
    }
    const machines = await listMachines(database, { kind: "user", userId });
    await Promise.all(machines.map((machine) => hub.disconnectIssuer(machine.id, key)));
    return context.body(null, 204);
  });

  return routes;
}
