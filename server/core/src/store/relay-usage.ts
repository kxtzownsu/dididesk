import { and, eq, lt, sql } from "drizzle-orm";
import type { Database } from "../database/database.ts";
import { relayUsage } from "../database/schema.ts";
import type { RelayUsage } from "../ice/usage.ts";

export function monthOf(at: Date): string {
  return at.toISOString().slice(0, 7);
}

export function createStoredRelayUsage(database: Database, limitSeconds: number): RelayUsage {
  return {
    async isExhausted(userHash, at) {
      const [row] = await database
        .select({ seconds: relayUsage.seconds })
        .from(relayUsage)
        .where(and(eq(relayUsage.userHash, userHash), eq(relayUsage.month, monthOf(at))));
      return (row?.seconds ?? 0) >= limitSeconds;
    },
    async record(userHash, seconds, at) {
      await database
        .insert(relayUsage)
        .values({ userHash, month: monthOf(at), seconds })
        .onConflictDoUpdate({
          target: [relayUsage.userHash, relayUsage.month],
          set: { seconds: sql`${relayUsage.seconds} + ${seconds}` },
        });
    },
  };
}

export async function deleteUsageBefore(database: Database, month: string): Promise<void> {
  await database.delete(relayUsage).where(lt(relayUsage.month, month));
}
