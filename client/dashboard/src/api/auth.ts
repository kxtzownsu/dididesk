import { createAuthClient } from "better-auth/react";
import { UserFacingError } from "../lib/errors.ts";

export const auth = createAuthClient();

type AuthError = { code?: string | undefined; message?: string | undefined; status: number };
type AuthResult = { error: AuthError | null };

export function requireSuccess({ error }: AuthResult): void {
  if (error) {
    throw new UserFacingError(error.message || "Can't reach the server. Try again in a moment.");
  }
}

export async function expectAuth(result: Promise<AuthResult>): Promise<void> {
  requireSuccess(await result);
}
