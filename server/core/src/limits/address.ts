const MAPPED_IPV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

function groupsOf(part: string): string[] {
  return part === "" ? [] : part.split(":");
}

export function addressBucket(address: string): string {
  const mapped = MAPPED_IPV4.exec(address)?.[1];
  if (mapped) return mapped;
  if (!address.includes(":")) return address;
  const [head = "", tail = ""] = address.split("::");
  const leading = groupsOf(head);
  const trailing = groupsOf(tail);
  const zeros = Array<string>(Math.max(0, 8 - leading.length - trailing.length)).fill("0");
  const network = [...leading, ...zeros, ...trailing].slice(0, 4);
  return `${network.map((group) => Number.parseInt(group, 16).toString(16)).join(":")}::/64`;
}
