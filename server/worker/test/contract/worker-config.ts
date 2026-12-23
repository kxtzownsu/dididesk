import { fileURLToPath } from "node:url";
import { experimental_readRawConfig, type Unstable_RawConfig } from "wrangler";

export const workerRoot = new URL("../../", import.meta.url);

export function readWorkerConfig(): Unstable_RawConfig {
  const config = fileURLToPath(new URL("wrangler.jsonc", workerRoot));
  return experimental_readRawConfig({ config }).rawConfig;
}
