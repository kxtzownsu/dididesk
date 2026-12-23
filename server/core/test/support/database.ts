import { Database as SqliteDatabase } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import type { Database } from "../../src/database/database.ts";
import { migrationsFolder } from "../../src/database/migrations.ts";
import * as schema from "../../src/database/schema.ts";

export function createTestDatabase(): Database {
  const client = new SqliteDatabase(":memory:");
  client.run("PRAGMA foreign_keys = ON");
  const database = drizzle(client, { schema });
  migrate(database, { migrationsFolder });
  return database;
}
