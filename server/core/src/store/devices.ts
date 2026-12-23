import type { Device } from "@opendesk/protocol";
import { and, asc, eq } from "drizzle-orm";
import type { Database } from "../database/database.ts";
import { devices } from "../database/schema.ts";

const device = { key: devices.key, label: devices.label, createdAt: devices.createdAt };

export function listDevices(database: Database, userId: string): Promise<Device[]> {
  return Promise.resolve(
    database
      .select(device)
      .from(devices)
      .where(eq(devices.userId, userId))
      .orderBy(asc(devices.createdAt)),
  );
}

export async function isDeviceOf(
  database: Database,
  userId: string,
  key: string,
): Promise<boolean> {
  const found = await database
    .select({ key: devices.key })
    .from(devices)
    .where(and(eq(devices.userId, userId), eq(devices.key, key)));
  return found.length > 0;
}

export async function saveDevice(
  database: Database,
  entry: Device & { userId: string },
): Promise<Device> {
  const [saved] = await database
    .insert(devices)
    .values(entry)
    .onConflictDoUpdate({ target: [devices.userId, devices.key], set: { label: entry.label } })
    .returning(device);
  if (!saved) throw new Error("saving a device returned no row");
  return saved;
}

export async function deleteDevice(
  database: Database,
  userId: string,
  key: string,
): Promise<boolean> {
  const deleted = await database
    .delete(devices)
    .where(and(eq(devices.userId, userId), eq(devices.key, key)))
    .returning({ key: devices.key });
  return deleted.length > 0;
}
