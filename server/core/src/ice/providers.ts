import type { Configuration } from "../configuration.ts";
import type { Clock } from "../support/clock.ts";
import { createCloudflareProvider } from "./cloudflare.ts";
import { createCoturnProvider } from "./coturn.ts";
import { createDirectProvider } from "./direct.ts";
import type { IceProviders } from "./provider.ts";

export function createIceProviders(configuration: Configuration, clock: Clock): IceProviders {
  const { cloudflare, coturn, stunUrls, relayTtlSeconds } = configuration;
  return {
    ...(cloudflare && { cloudflare: createCloudflareProvider(cloudflare, relayTtlSeconds) }),
    ...(coturn && { coturn: createCoturnProvider(coturn, relayTtlSeconds, clock) }),
    direct: createDirectProvider(stunUrls),
  };
}
