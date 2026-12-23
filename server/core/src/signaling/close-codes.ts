export const CLOSE = {
  unsupportedData: { code: 1003, reason: "text messages only" },
  messageTooLarge: { code: 1009, reason: "message too large" },
  replaced: { code: 4000, reason: "replaced by a newer connection" },
  removed: { code: 4001, reason: "access removed" },
  unresponsive: { code: 4002, reason: "no ping received" },
} as const;

export type CloseReason = (typeof CLOSE)[keyof typeof CLOSE];
