import { RegisterProjectRequest } from "@opendesk/protocol";
import { Hono } from "hono";
import type { Auth } from "../../auth/auth.ts";
import { listProjectMachineIds } from "../../store/machines.ts";
import { deleteProject, isProjectOf, listProjects, saveProject } from "../../store/projects.ts";
import { requireUser } from "../authentication.ts";
import { readBody } from "../body.ts";
import type { AppDependencies } from "../dependencies.ts";
import type { UserEnvironment } from "../environment.ts";
import { ApiFailure } from "../failure.ts";

export function projectRoutes(dependencies: AppDependencies, auth: Auth) {
  const { database, hub, clock } = dependencies;
  const routes = new Hono<UserEnvironment>();
  routes.use(requireUser(dependencies, auth));

  routes.get("/", async (context) => {
    return context.json(await listProjects(database, context.get("userId")));
  });

  routes.post("/", async (context) => {
    const request = await readBody(context, RegisterProjectRequest);
    const createdAt = clock.now().getTime();
    const userId = context.get("userId");
    const project = await saveProject(database, { ...request, userId, createdAt });
    if (!project) throw new ApiFailure("conflict", "this key is registered to someone else");
    return context.json(project, 201);
  });

  routes.delete("/:key", async (context) => {
    const userId = context.get("userId");
    const key = context.req.param("key");
    if (!(await isProjectOf(database, userId, key))) {
      throw new ApiFailure("not-found", "no such project");
    }
    const machineIds = await listProjectMachineIds(database, key);
    await deleteProject(database, userId, key);
    await Promise.all(machineIds.map((id) => hub.disconnectMachine(id)));
    return context.body(null, 204);
  });

  return routes;
}
