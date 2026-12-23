import type { Machine } from "@opendesk/protocol";
import { formatAgo } from "./format.ts";

export function presence(machine: Machine): string {
  if (machine.online) return "Online";
  if (machine.lastSeenAt === null) return "Never connected";
  return `Offline, last seen ${formatAgo(machine.lastSeenAt)}`;
}
