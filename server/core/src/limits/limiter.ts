export type RateLimitRule =
  "sign-in" | "sign-in-email" | "mail" | "pairing-create" | "pairing-lookup" | "session-request";

export const RATE_LIMIT_PERIOD_SECONDS = 60;
export const RATE_LIMITS: Record<RateLimitRule, number> = {
  "sign-in": 10,
  "sign-in-email": 30,
  mail: 3,
  "pairing-create": 10,
  "pairing-lookup": 20,
  "session-request": 60,
};

export type RateLimiter = {
  consume(rule: RateLimitRule, key: string): Promise<boolean>;
};
