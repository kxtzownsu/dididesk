import type { Machine } from "@dididesk/protocol";
import { formatAgo } from "./format.ts";

export function lastSeen(machine: Machine): string {
  if (machine.online) return "Now";
  if (machine.lastSeenAt === null) return "Never connected";
  return formatAgo(machine.lastSeenAt);
}

export function presence(machine: Machine): string {
  if (machine.online) return "Online";
  if (machine.lastSeenAt === null) return "Never connected";
  return `Offline, last seen ${formatAgo(machine.lastSeenAt)}`;
}
