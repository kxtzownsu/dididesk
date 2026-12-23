import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import type { Configuration } from "../configuration.ts";
import type { Database } from "../database/database.ts";
import * as schema from "../database/schema.ts";
import { describeError, type Log, withoutQueryParameters } from "../support/log.ts";
import type { PasswordHasher } from "./passwords.ts";
import { FIRST_ACCOUNT_ID, isSignupOpen } from "./signup.ts";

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
      password: passwords,
      revokeSessionsOnPasswordReset: true,
    },
    verification: { storeIdentifier: "hashed" },
    disabledPaths: ["/verify-password", "/request-password-reset"],
    hooks: {
      before: createAuthMiddleware(async ({ path }) => {
        if (!path.startsWith("/sign-up")) return;
        if (await isSignupOpen(database, configuration.signup)) return;
        throw new APIError("FORBIDDEN", { message: "sign-up is closed" });
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: (user) =>
            Promise.resolve({
              data: configuration.signup === "first" ? { ...user, id: FIRST_ACCOUNT_ID } : user,
            }),
        },
      },
    },
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    advanced: {
      useSecureCookies: configuration.publicOrigin.startsWith("https:"),
      defaultCookieAttributes: { sameSite: "strict", httpOnly: true },
      ipAddress: { disableIpTracking: true },
    },
    onAPIError: {
      onError: (error) => {
        if (isAPIError(error) && error.statusCode < 500) return;
        log({ level: "error", message: "auth", error: describeError(error) });
      },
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
