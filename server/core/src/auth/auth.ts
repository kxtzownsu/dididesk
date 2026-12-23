import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Configuration } from "../configuration.ts";
import type { Database } from "../database/database.ts";
import * as schema from "../database/schema.ts";
import { type Log, withoutQueryParameters } from "../support/log.ts";
import type { PasswordHasher } from "./passwords.ts";

export const AUTH_PATH = "/api/auth";

export type AuthDependencies = {
  configuration: Configuration;
  database: Database;
  passwords: PasswordHasher;
  log: Log;
};
export type Auth = {
  handle(request: Request): Promise<Response>;
  sessionUser(headers: Headers): Promise<string | null>;
};

export function createAuth(dependencies: AuthDependencies): Auth {
  const { configuration, database, passwords, log } = dependencies;
  const auth = betterAuth({
    appName: configuration.name,
    baseURL: configuration.publicOrigin,
    basePath: AUTH_PATH,
    secret: configuration.authSecret,
    trustedOrigins: [configuration.publicOrigin],
    database: drizzleAdapter(database, { provider: "sqlite", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !configuration.signup,
      password: passwords,
    },
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    advanced: {
      useSecureCookies: configuration.publicOrigin.startsWith("https:"),
      defaultCookieAttributes: { sameSite: "strict", httpOnly: true },
      ipAddress: { disableIpTracking: true },
    },
    logger: {
      level: "error",
      log: (_level, message) =>
        log({ level: "error", message: "auth", error: withoutQueryParameters(message) }),
    },
  });
  return {
    handle: (request) => auth.handler(request),
    async sessionUser(headers) {
      const session = await auth.api.getSession({ headers });
      return session?.user.id ?? null;
    },
  };
}
