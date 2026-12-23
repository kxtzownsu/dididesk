import { eq } from "drizzle-orm";
import type { Database } from "../database/database.ts";
import { devices, machines } from "../database/schema.ts";

export async function listMachineIssuers(
  database: Database,
  machineId: string,
): Promise<string[] | null> {
  const rows = await database
    .select({ projectKey: machines.projectKey, deviceKey: devices.key })
    .from(machines)
    .leftJoin(devices, eq(devices.userId, machines.ownerId))
    .where(eq(machines.id, machineId));
  if (rows.length === 0) return null;
  return rows.flatMap(({ projectKey, deviceKey }) => projectKey ?? deviceKey ?? []);
}
