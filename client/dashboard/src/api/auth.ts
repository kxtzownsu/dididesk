import { createAuthClient } from "better-auth/react";
import { UserFacingError } from "../lib/errors.ts";

export const auth = createAuthClient();

type AuthResult = { error: { message?: string | undefined; status: number } | null };

export async function expectAuth(result: Promise<AuthResult>): Promise<void> {
  const { error } = await result;
  if (error) {
    throw new UserFacingError(error.message || "Can't reach the server. Try again in a moment.");
  }
}
