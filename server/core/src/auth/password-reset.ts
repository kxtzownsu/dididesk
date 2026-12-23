import type { verification } from "../database/schema.ts";
import { randomBase64Url, sha256 } from "../support/secrets.ts";

export const RESET_LIFETIME_MINUTES = 30;
const TOKEN_BYTES = 32;

export type ResetAccount = { id: string; email: string };
export type PasswordReset = { token: string; record: typeof verification.$inferInsert };

export function chooseAccount(
  accounts: readonly ResetAccount[],
  email: string | undefined,
): ResetAccount {
  const wanted = email?.trim().toLowerCase();
  const matches = wanted ? accounts.filter((account) => account.email === wanted) : accounts;
  const [account, another] = matches;
  if (!account) throw new Error(wanted ? `no account uses ${wanted}` : "there is no account yet");
  if (another) throw new Error("there are several accounts, so add the email of the one to reset");
  return account;
}

export async function preparePasswordReset(userId: string, now: Date): Promise<PasswordReset> {
  const token = randomBase64Url(TOKEN_BYTES);
  return {
    token,
    record: {
      id: crypto.randomUUID(),
      identifier: await sha256(`reset-password:${token}`),
      value: userId,
      expiresAt: new Date(now.getTime() + RESET_LIFETIME_MINUTES * 60_000),
      createdAt: now,
      updatedAt: now,
    },
  };
}

export function passwordResetLink(publicOrigin: string, token: string): string {
  return `${publicOrigin}/reset-password#${token}`;
}

export function describePasswordReset(email: string, publicOrigin: string, token: string): string {
  const link = passwordResetLink(publicOrigin, token);
  return `Open this link within ${RESET_LIFETIME_MINUTES} minutes to choose a new password for ${email}:\n\n${link}`;
}
