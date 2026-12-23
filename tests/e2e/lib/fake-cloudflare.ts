import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { TurnRelay } from "./turn.ts";

const CREDENTIALS = /^\/v1\/turn\/keys\/[^/]+\/credentials\/(.+)$/;
const REVOKE = /^(.+)\/revoke$/;
const LIFETIME_SECONDS = 600;

export type FakeCloudflare = { url: string; revoked(): number; stop(): Promise<void> };

function iceServers(relay: TurnRelay) {
  const username = `${Math.floor(Date.now() / 1000) + LIFETIME_SECONDS}:${randomUUID()}`;
  const credential = createHmac("sha1", relay.secret).update(username).digest("base64");
  return [{ urls: [relay.url], username, credential }];
}

export async function startFakeCloudflare(relay: TurnRelay): Promise<FakeCloudflare> {
  let revoked = 0;
  const revoke = async (username: string) => {
    await relay.revoke(username.slice(username.indexOf(":") + 1));
    revoked += 1;
  };
  const api = createServer((request, response) => {
    const action = CREDENTIALS.exec(request.url ?? "")?.[1] ?? "";
    const username = REVOKE.exec(action)?.[1];
    if (action === "generate-ice-servers") {
      response.writeHead(201, { "content-type": "application/json" });
      response.end(JSON.stringify({ iceServers: iceServers(relay) }));
    } else if (username) {
      revoke(decodeURIComponent(username)).then(
        () => response.writeHead(200).end(),
        (error: unknown) => response.writeHead(500).end(String(error)),
      );
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    api.once("error", reject);
    api.listen(0, "127.0.0.1", resolve);
  });
  const address = api.address();
  if (!address || typeof address !== "object") throw new Error("the fake TURN API has no port");
  return {
    url: `http://127.0.0.1:${address.port}/`,
    revoked: () => revoked,
    stop: () =>
      new Promise((resolve) => {
        api.close(() => resolve());
        api.closeAllConnections();
      }),
  };
}

export function redirectModule(apiUrl: string): string {
  return [
    `const cloudflare = "https://rtc.live.cloudflare.com/";`,
    `const forward = globalThis.fetch.bind(globalThis);`,
    `globalThis.fetch = ((input, init) =>`,
    `  forward(`,
    `    typeof input === "string" && input.startsWith(cloudflare)`,
    `      ? ${JSON.stringify(apiUrl)} + input.slice(cloudflare.length)`,
    `      : input,`,
    `    init,`,
    `  )) as typeof fetch;`,
    ``,
  ].join("\n");
}
