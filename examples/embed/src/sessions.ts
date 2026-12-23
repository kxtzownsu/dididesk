import { randomId } from "@dididesk/grants";

export const SESSION_SECONDS = 8 * 60 * 60;

export type Sessions = ReturnType<typeof createSessions>;

export function createSessions() {
  const sessions = new Map<string, { userId: string; expiresAt: number }>();
  return {
    start(userId: string): string {
      const token = randomId();
      sessions.set(token, { userId, expiresAt: Date.now() + SESSION_SECONDS * 1000 });
      return token;
    },
    userId(token: string): string | null {
      const session = sessions.get(token);
      return session && session.expiresAt > Date.now() ? session.userId : null;
    },
    end(token: string): void {
      sessions.delete(token);
    },
  };
}
