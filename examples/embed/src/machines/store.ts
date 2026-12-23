import { Database } from "bun:sqlite";
import * as v from "valibot";
import { type Machine, Machines } from "../shared/api.ts";

const COLUMNS = "machine_id AS machineId, host_key AS hostKey, name, platform";

export type MachineStore = ReturnType<typeof openMachineStore>;

export function openMachineStore(path: string) {
  const database = new Database(path, { create: true, strict: true });
  database.run(`CREATE TABLE IF NOT EXISTS machines (
    machine_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    host_key TEXT NOT NULL,
    name TEXT NOT NULL,
    platform TEXT NOT NULL
  )`);
  const select = `SELECT ${COLUMNS} FROM machines WHERE user_id = ?`;

  return {
    list(userId: string): Machine[] {
      return v.parse(Machines, database.query(`${select} ORDER BY name`).all(userId));
    },
    owns(userId: string, machineId: string): boolean {
      return database.query(`${select} AND machine_id = ?`).get(userId, machineId) !== null;
    },
    save(userId: string, { machineId, hostKey, name, platform }: Machine): void {
      database
        .query("INSERT OR REPLACE INTO machines VALUES (?, ?, ?, ?, ?)")
        .run(machineId, userId, hostKey, name, platform);
    },
    remove(userId: string, machineId: string): void {
      database
        .query("DELETE FROM machines WHERE user_id = ? AND machine_id = ?")
        .run(userId, machineId);
    },
  };
}
