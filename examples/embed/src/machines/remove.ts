import type { Config } from "../config.ts";
import { unpairMachine } from "./opendesk.ts";
import type { MachineStore } from "./store.ts";

export async function removeMachine(
  config: Config,
  machines: MachineStore,
  userId: string,
  machineId: string,
): Promise<void> {
  await unpairMachine(config, userId, machineId);
  machines.remove(userId, machineId);
}

export async function cutOffUser(
  config: Config,
  machines: MachineStore,
  userId: string,
): Promise<void> {
  const owned = machines.list(userId);
  await Promise.all(
    owned.map(({ machineId }) => removeMachine(config, machines, userId, machineId)),
  );
}
