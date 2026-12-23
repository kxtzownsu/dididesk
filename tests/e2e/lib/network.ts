import { createServer } from "node:net";
import { networkInterfaces } from "node:os";

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => {
        if (address && typeof address === "object") resolve(address.port);
        else reject(new Error("no port was assigned"));
      });
    });
  });
}

export function relayAddress(): string {
  const external = Object.entries(networkInterfaces())
    .filter(([name]) => /^(en|eth|wl)/.test(name))
    .flatMap(([, addresses]) => addresses ?? [])
    .find(
      (address) =>
        address.family === "IPv4" && !address.internal && !address.address.startsWith("169.254."),
    );
  return external?.address ?? "127.0.0.1";
}
