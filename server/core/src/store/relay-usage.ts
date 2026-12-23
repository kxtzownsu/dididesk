import { and, eq, lt, lte, sql } from "drizzle-orm";
import type { Database } from "../database/database.ts";
import { relayUsage } from "../database/schema.ts";
import type { RelayUsage } from "../ice/usage.ts";

export function monthOf(at: Date): string {
  return at.toISOString().slice(0, 7);
}

export function createStoredRelayUsage(database: Database, limitSeconds: number): RelayUsage {
  return {
    async reserve(accountHash, seconds, at) {
      const reserved = await database
        .insert(relayUsage)
        .select(
          sql`select ${accountHash}, ${monthOf(at)}, ${seconds} where ${seconds} <= ${limitSeconds}`,
        )
        .onConflictDoUpdate({
          target: [relayUsage.userHash, relayUsage.month],
          set: { seconds: sql`${relayUsage.seconds} + ${seconds}` },
          setWhere: lte(relayUsage.seconds, limitSeconds - seconds),
        })
        .returning({ seconds: relayUsage.seconds });
      return reserved.length > 0;
    },
    async giveBack(accountHash, seconds, at) {
      await database
        .update(relayUsage)
        .set({ seconds: sql`max(0, ${relayUsage.seconds} - ${seconds})` })
        .where(and(eq(relayUsage.userHash, accountHash), eq(relayUsage.month, monthOf(at))));
    },
  };
}

export async function deleteUsageBefore(database: Database, month: string): Promise<void> {
  await database.delete(relayUsage).where(lt(relayUsage.month, month));
}
