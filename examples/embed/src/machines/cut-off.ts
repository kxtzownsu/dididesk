import type { Config } from "../config.ts";
import { endSessions } from "./opendesk.ts";
import type { MachineStore } from "./store.ts";

export async function cutOffUser(
  config: Config,
  machines: MachineStore,
  userId: string,
): Promise<void> {
  const owned = machines.list(userId);
  await Promise.all(owned.map(({ machineId }) => endSessions(config, userId, machineId)));
}
