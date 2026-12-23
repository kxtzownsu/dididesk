import { BlockList, isIP } from "node:net";
import type { Subnet } from "./settings.ts";

const MAPPED_IPV4 = /^::ffff:(?=\d+\.)/i;
const UNKNOWN = "unknown";

export function createClientAddress(
  trustedProxies: readonly Subnet[],
  connectionAddress: (request: Request) => string | null,
): (request: Request) => string {
  const trusted = new BlockList();
  for (const { address, prefix, family } of trustedProxies) {
    trusted.addSubnet(address, prefix, family);
  }
  const isTrusted = (address: string) =>
    isIP(address) !== 0 && trusted.check(address, isIP(address) === 4 ? "ipv4" : "ipv6");

  return (request) => {
    let client = connectionAddress(request)?.replace(MAPPED_IPV4, "") ?? UNKNOWN;
    const forwarded = request.headers.get("x-forwarded-for")?.split(",") ?? [];
    while (isTrusted(client)) {
      const previous = forwarded.pop()?.trim().replace(MAPPED_IPV4, "");
      if (!previous || isIP(previous) === 0) break;
      client = previous;
    }
    return client;
  };
}
