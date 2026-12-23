export const CLOSE = {
  unsupportedData: { code: 1003, reason: "text messages only" },
  messageTooLarge: { code: 1009, reason: "message too large" },
  failed: { code: 1011, reason: "the server failed" },
  replaced: { code: 4000, reason: "replaced by a newer connection" },
  removed: { code: 4001, reason: "access removed" },
  crowded: { code: 4003, reason: "too many connections" },
  flooding: { code: 4004, reason: "too many messages" },
  unresponsive: { code: 4002, reason: "no ping received" },
} as const;

export type CloseReason = (typeof CLOSE)[keyof typeof CLOSE];
