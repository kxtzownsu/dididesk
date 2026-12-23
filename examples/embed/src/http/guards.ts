import type { Context, MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { defineMiddleware } from "hono/handler";
import * as v from "valibot";
import { findUser } from "../accounts.ts";
import type { Sessions } from "../sessions.ts";
import type { AppEnvironment } from "./environment.ts";

export const SESSION_COOKIE = "embed_session";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireSameOrigin(appOrigin: string): MiddlewareHandler {
  return async (context, next) => {
    const isSafe = SAFE_METHODS.has(context.req.method);
    if (!isSafe && context.req.header("origin") !== appOrigin) {
      return context.json({ error: "The request came from another site" }, 403);
    }
    await next();
    return undefined;
  };
}

export function requireUser(sessions: Sessions) {
  return defineMiddleware<AppEnvironment>(async (context, next) => {
    const userId = sessions.userId(getCookie(context, SESSION_COOKIE) ?? "");
    const user = userId === null ? null : findUser(userId);
    if (!user) return context.json({ error: "Sign in first" }, 401);
    context.set("user", user);
    await next();
    return undefined;
  });
}

export const requirePaidPlan = defineMiddleware<AppEnvironment>(async (context, next) => {
  if (context.get("user").plan !== "paid") {
    return context.json({ error: "Your plan does not include remote access" }, 403);
  }
  await next();
  return undefined;
});

export async function readBody<const S extends v.GenericSchema>(
  context: Context,
  schema: S,
): Promise<v.InferOutput<S> | null> {
  const body: unknown = await context.req.json().catch(() => null);
  const result = v.safeParse(schema, body);
  return result.success ? result.output : null;
}
