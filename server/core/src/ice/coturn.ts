import type { Coturn } from "../configuration.ts";
import type { Clock } from "../support/clock.ts";
import { encodeBase64 } from "../support/secrets.ts";
import type { IceProvider } from "./provider.ts";

const encoder = new TextEncoder();

async function signUsername(secret: string, username: string): Promise<string> {
  const algorithm = { name: "HMAC", hash: "SHA-1" };
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), algorithm, false, [
    "sign",
  ]);
  return encodeBase64(
    new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(username))),
  );
}

export function createCoturnProvider(
  coturn: Coturn,
  ttlSeconds: number,
  clock: Clock,
): IceProvider {
  return {
    async issue(userHash) {
      const expiresAt = Math.floor(clock.now().getTime() / 1000) + ttlSeconds;
      const username = `${expiresAt}:${userHash}`;
      const credential = await signUsername(coturn.secret, username);
      return { iceServers: [{ urls: coturn.urls, username, credential }], revocation: null };
    },
  };
}
