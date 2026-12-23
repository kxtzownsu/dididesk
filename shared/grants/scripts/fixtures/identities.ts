import { signingKeyFromSeed, toBase64Url } from "../../src/index.ts";

export const NOW = new Date("2026-12-23T12:00:00Z");
export const NOW_SECONDS = Math.floor(NOW.getTime() / 1000);
export const MACHINE_ID = "machine_0123456789AB";
export const OTHER_MACHINE_ID = "machine_BA9876543210";
export const SESSION_ID = "session_0123456789AB";
export const ORIGIN = "https://desk.example.com";
export const TOKEN_ID = "token_0123456789ABCD";
export const CHALLENGE = toBase64Url(new Uint8Array(32).fill(0x5a));
export const OTHER_CHALLENGE = toBase64Url(new Uint8Array(32).fill(0xa5));
export const SDP = "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\na=fingerprint:sha-256 AA:BB:CC\r\n";

export type Identity = Awaited<ReturnType<typeof identity>>;

export async function identity(fill: number) {
  const seed = new Uint8Array(32).fill(fill);
  const key = await signingKeyFromSeed(seed);
  return { key, seed: toBase64Url(seed), publicKey: key.publicKey };
}

export const host = await identity(1);
export const device = await identity(2);
export const viewer = await identity(3);
export const project = await identity(4);
export const stranger = await identity(5);
