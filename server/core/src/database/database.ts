import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type * as schema from "./schema.ts";

export type DatabaseSchema = typeof schema;
export type Database = BaseSQLiteDatabase<"sync" | "async", unknown, DatabaseSchema>;
