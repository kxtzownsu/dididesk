import { fromBase64Url, type SigningKey, signingKeyFromSeed } from "@opendesk/client/server";
import * as v from "valibot";

export const Origin = v.pipe(
  v.string(),
  v.url(),
  v.regex(/^https?:\/\//),
  v.transform((text) => new URL(text).origin),
);

const Environment = v.object({
  OPENDESK_URL: Origin,
  OPENDESK_PROJECT_KEY: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{43}$/)),
  APP_ORIGIN: v.optional(Origin, "http://localhost:3000"),
  PORT: v.optional(v.pipe(v.string(), v.regex(/^\d+$/), v.transform(Number)), "3000"),
  MACHINES_DATABASE: v.optional(v.string(), "machines.sqlite"),
});

export type Config = {
  openDeskOrigin: string;
  appOrigin: string;
  projectKey: SigningKey;
  port: number;
  databasePath: string;
};

export function loadProjectKey(seed: string): Promise<SigningKey> {
  return signingKeyFromSeed(fromBase64Url(seed));
}

export async function readConfig(source: Record<string, string | undefined>): Promise<Config> {
  const result = v.safeParse(Environment, source);
  if (!result.success) {
    const names = result.issues.map((issue) => v.getDotPath(issue) ?? "environment");
    throw new Error(`missing or invalid settings: ${[...new Set(names)].join(", ")}`);
  }
  const environment = result.output;
  return {
    openDeskOrigin: environment.OPENDESK_URL,
    appOrigin: environment.APP_ORIGIN,
    projectKey: await loadProjectKey(environment.OPENDESK_PROJECT_KEY),
    port: environment.PORT,
    databasePath: environment.MACHINES_DATABASE,
  };
}
