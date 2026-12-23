import type { MiddlewareHandler } from "hono";
import {
  RATE_LIMIT_PERIOD_SECONDS,
  type RateLimiter,
  type RateLimitRule,
} from "../limits/limiter.ts";
import type { Actor } from "../store/actor.ts";
import type { ActorEnvironment, AppEnvironment } from "./environment.ts";
import { ApiFailure } from "./failure.ts";

export async function refuseAbove(
  limiter: RateLimiter,
  rule: RateLimitRule,
  key: string,
): Promise<Response | null> {
  if (await limiter.consume(rule, key)) return null;
  return new ApiFailure("rate-limited", "too many requests, try again in a minute").toResponse({
    "retry-after": String(RATE_LIMIT_PERIOD_SECONDS),
  });
}

function actorKey(actor: Actor): string {
  return actor.kind === "user" ? `user:${actor.userId}` : `project:${actor.projectKey}`;
}

export function limitByAddress(
  limiter: RateLimiter,
  rule: RateLimitRule,
): MiddlewareHandler<AppEnvironment> {
  return async (context, next) => {
    const refusal = await refuseAbove(limiter, rule, context.get("address"));
    if (refusal) return refusal;
    await next();
  };
}

export function limitByActor(
  limiter: RateLimiter,
  rule: RateLimitRule,
): MiddlewareHandler<ActorEnvironment> {
  return async (context, next) => {
    const refusal = await refuseAbove(limiter, rule, actorKey(context.get("actor")));
    if (refusal) return refusal;
    await next();
  };
}
