import { claimPairing, type PairedMachine } from "@dididesk/client/pairing";
import { signProjectToken } from "@dididesk/grants";
import type { Config } from "../config.ts";

const REQUEST_TIMEOUT_MS = 10_000;

async function authorize({ projectKey, didiDeskOrigin }: Config, userId: string): Promise<string> {
  const token = await signProjectToken(projectKey, { aud: didiDeskOrigin, sub: userId });
  return `Bearer ${token}`;
}

export async function pairMachine(
  config: Config,
  userId: string,
  code: string,
): Promise<PairedMachine> {
  return claimPairing({
    serverUrl: config.didiDeskOrigin,
    code,
    issuer: { key: config.projectKey.publicKey, kind: "project" },
    authorization: await authorize(config, userId),
  });
}

export async function unpairMachine(
  config: Config,
  userId: string,
  machineId: string,
): Promise<void> {
  const response = await fetch(new URL(`/api/machines/${machineId}`, config.didiDeskOrigin), {
    method: "DELETE",
    headers: { authorization: await authorize(config, userId) },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Dididesk did not remove the machine: status ${response.status}`);
  }
}
