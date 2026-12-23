import type { IceProvider } from "./provider.ts";

export function createDirectProvider(stunUrls: string[]): IceProvider {
  return {
    lifetimeSeconds: 0,
    issue: () => Promise.resolve({ iceServers: [{ urls: stunUrls }], revocation: null }),
  };
}
