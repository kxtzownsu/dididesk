export const LATENCY = [
  21, 24, 22, 28, 35, 31, 26, 24, 23, 30, 44, 52, 47, 38, 33, 29, 27, 26, 31, 36, 34, 28, 25, 23,
  22, 26, 29, 33, 30, 27, 24, 24,
];

export const MACHINES = [
  { id: "mch_01", name: "Studio Mac", place: "Desk at home", tone: "ok", word: "Ready" },
  { id: "mch_02", name: "Mac mini", place: "Office shelf", tone: "busy", word: "Connecting" },
  { id: "mch_03", name: "MacBook Air", place: "Last seen today", tone: "idle", word: "Asleep" },
  { id: "mch_04", name: "Build Mac", place: "Needs permission", tone: "warn", word: "Check" },
  { id: "mch_05", name: "Old iMac", place: "Key was removed", tone: "bad", word: "Blocked" },
] as const;
