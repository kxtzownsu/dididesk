import type { Database } from "../database/database.ts";
import { user } from "../database/schema.ts";

export const SIGNUP_MODES = ["first", "open", "closed"] as const;
export type SignupMode = (typeof SIGNUP_MODES)[number];

export const FIRST_ACCOUNT_ID = "first-account";

export async function isSignupOpen(database: Database, mode: SignupMode): Promise<boolean> {
  if (mode !== "first") return mode === "open";
  const accounts = await database.select({ id: user.id }).from(user).limit(1);
  return accounts.length === 0;
}
