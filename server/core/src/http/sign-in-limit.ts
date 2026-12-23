import type { MiddlewareHandler } from "hono";
import * as v from "valibot";
import type { RateLimiter } from "../limits/limiter.ts";
import { sha256 } from "../support/secrets.ts";
import type { AppEnvironment } from "./environment.ts";
import { refuseAbove } from "./rate-limit.ts";

const SignIn = v.object({ email: v.string() });

async function readEmail(request: Request): Promise<string | null> {
  try {
    const result = v.safeParse(SignIn, await request.clone().json());
    return result.success ? result.output.email.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

export function limitByEmail(limiter: RateLimiter): MiddlewareHandler<AppEnvironment> {
  return async (context, next) => {
    const email = await readEmail(context.req.raw);
    const refusal =
      email === null ? null : await refuseAbove(limiter, "sign-in-email", await sha256(email));
    if (refusal) return refusal;
    await next();
  };
}
