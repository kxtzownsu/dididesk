import { readIssuer, verifyProjectToken } from "@dididesk/grants";
import { Token } from "@dididesk/protocol";
import type { Context, MiddlewareHandler } from "hono";
import * as v from "valibot";
import type { Auth } from "../auth/auth.ts";
import type { Actor } from "../store/actor.ts";
import { isProject } from "../store/projects.ts";
import type { AppDependencies } from "./dependencies.ts";
import type { ActorEnvironment, UserEnvironment } from "./environment.ts";
import { ApiFailure } from "./failure.ts";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function readBearer(context: Context): string | null {
  return /^Bearer ([^\s]+)$/i.exec(context.req.header("authorization") ?? "")?.[1] ?? null;
}

export function requireSameOrigin(publicOrigin: string): MiddlewareHandler {
  return async (context, next) => {
    checkOrigin(context, publicOrigin);
    await next();
  };
}

function checkOrigin(context: Context, publicOrigin: string): void {
  if (SAFE_METHODS.has(context.req.method)) return;
  if (context.req.header("origin") !== publicOrigin) {
    throw new ApiFailure("forbidden", "the request came from another origin");
  }
}

async function authenticateUser(
  context: Context,
  auth: Auth,
  publicOrigin: string,
): Promise<string> {
  checkOrigin(context, publicOrigin);
  const userId = await auth.sessionUser(context.req.raw.headers);
  if (!userId) throw new ApiFailure("unauthorized", "sign in first");
  return userId;
}

async function authenticateProject(
  { database, clock, configuration }: AppDependencies,
  token: string,
): Promise<Actor> {
  const projectKey = v.is(Token, token) ? readIssuer(token) : null;
  const claims =
    projectKey && (await isProject(database, projectKey))
      ? await verifyProjectToken(token, projectKey, configuration.publicOrigin, {
          now: clock.now(),
        })
      : null;
  if (!projectKey || !claims) throw new ApiFailure("unauthorized", "invalid project token");
  return { kind: "project", projectKey, projectUser: claims.sub };
}

export function requireActor(
  dependencies: AppDependencies,
  auth: Auth,
): MiddlewareHandler<ActorEnvironment> {
  const { publicOrigin } = dependencies.configuration;
  return async (context, next) => {
    const token = readBearer(context);
    const actor: Actor = token
      ? await authenticateProject(dependencies, token)
      : { kind: "user", userId: await authenticateUser(context, auth, publicOrigin) };
    context.set("actor", actor);
    await next();
  };
}

export function requireUser(
  dependencies: AppDependencies,
  auth: Auth,
): MiddlewareHandler<UserEnvironment> {
  const { publicOrigin } = dependencies.configuration;
  return async (context, next) => {
    context.set("userId", await authenticateUser(context, auth, publicOrigin));
    await next();
  };
}
