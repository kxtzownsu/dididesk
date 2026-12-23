import type { IceProvider } from "./provider.ts";

export function createDirectProvider(stunUrls: string[]): IceProvider {
  return {
    issue: () => Promise.resolve({ iceServers: [{ urls: stunUrls }], revocation: null }),
  };
}
