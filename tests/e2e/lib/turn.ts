import { randomBytes } from "node:crypto";
import { artifacts } from "./build.ts";
import { relayAddress } from "./network.ts";
import { ManagedProcess } from "./process.ts";

export type TurnRelay = {
  url: string;
  secret: string;
  switchOff(): Promise<void>;
  switchOn(): Promise<void>;
  revoke(user: string): Promise<void>;
  stop(): Promise<void>;
  logs(): string;
};

export async function startTurnRelay(name: string): Promise<TurnRelay> {
  const address = relayAddress();
  const secret = randomBytes(24).toString("base64url");
  const relay = new ManagedProcess({
    name,
    command: artifacts().turn,
    args: ["-ip", address, "-secret", secret],
  });
  const [, port = ""] = await relay.started(/^listening (\d+)$/, 5000);
  const tell = async (command: string) => {
    await relay.request(command, (line) => line === command, 5000);
  };
  return {
    url: `turn:${address}:${port}?transport=udp`,
    secret,
    switchOff: () => tell("off"),
    switchOn: () => tell("on"),
    revoke: (user) => tell(`revoke ${user}`),
    stop: () => relay.stop(),
    logs: () => relay.logs(),
  };
}
