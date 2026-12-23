import { Hono } from "hono";
import type { Auth } from "../../auth/auth.ts";
import { requireSameOrigin } from "../authentication.ts";
import type { AppDependencies } from "../dependencies.ts";
import type { AppEnvironment } from "../environment.ts";
import { limitByAddress } from "../rate-limit.ts";
import { limitByEmail } from "../email-limit.ts";

const PASSWORD_PATHS = ["/sign-in/*", "/sign-up/*", "/change-password", "/reset-password"];
const MAIL_PATHS = ["/request-password-reset", "/send-verification-email"];

export function authRoutes({ configuration, limiter }: AppDependencies, auth: Auth) {
  const routes = new Hono<AppEnvironment>();
  routes.use(requireSameOrigin(configuration.publicOrigin));
  for (const path of PASSWORD_PATHS) routes.use(path, limitByAddress(limiter, "sign-in"));
  routes.use("/sign-in/*", limitByEmail(limiter, "sign-in-email"));
  for (const path of MAIL_PATHS) {
    routes.use(path, limitByAddress(limiter, "sign-in"), limitByEmail(limiter, "mail"));
  }
  routes.on(["GET", "POST"], "/*", (context) => auth.handle(context.req.raw));
  return routes;
}
