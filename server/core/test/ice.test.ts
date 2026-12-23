import { describe, expect, test } from "bun:test";
import { createCloudflareProvider } from "../src/ice/cloudflare.ts";
import { createCoturnProvider } from "../src/ice/coturn.ts";
import { createTestClock } from "./support/clock.ts";

const TURN = { keyId: "key-id", apiToken: "api-token-value" };
const ICE_SERVERS = [
  { urls: ["stun:stun.cloudflare.com:3478"] },
  { urls: ["turns:turn.cloudflare.com:443?transport=tcp"], username: "a/b.c", credential: "d" },
];

function recordRequests(respond: () => Response) {
  const requests: { url: string; init: RequestInit }[] = [];
  const send = (url: string, init: RequestInit) => {
    requests.push({ url, init });
    return Promise.resolve(respond());
  };
  return { requests, send };
}

describe("cloudflare", () => {
  test("asks for credentials tagged with the user hash", async () => {
    const { requests, send } = recordRequests(() =>
      Response.json({ iceServers: ICE_SERVERS }, { status: 201 }),
    );
    const lease = await createCloudflareProvider(TURN, 7200, send).issue("user-hash");
    expect(lease).toEqual({ iceServers: ICE_SERVERS, revocation: "a/b.c" });
    const [request] = requests;
    expect(request?.url).toBe(
      "https://rtc.live.cloudflare.com/v1/turn/keys/key-id/credentials/generate-ice-servers",
    );
    expect(request?.init.method).toBe("POST");
    expect(new Headers(request?.init.headers).get("authorization")).toBe("Bearer api-token-value");
    expect(request?.init.body).toBe('{"ttl":7200,"customIdentifier":"user-hash"}');
  });

  test("revokes by username", async () => {
    const { requests, send } = recordRequests(() => new Response(null, { status: 204 }));
    await createCloudflareProvider(TURN, 7200, send).revoke?.("a/b.c");
    expect(requests[0]?.url).toBe(
      "https://rtc.live.cloudflare.com/v1/turn/keys/key-id/credentials/a%2Fb.c/revoke",
    );
  });

  test("fails on errors and unexpected replies without exposing the token", async () => {
    for (const respond of [
      () => new Response("nope", { status: 500 }),
      () => Response.json({ iceServers: [] }),
      () => Response.json({ iceServers: ICE_SERVERS.slice(0, 1) }),
    ]) {
      const provider = createCloudflareProvider(TURN, 7200, recordRequests(respond).send);
      const error = await provider.issue("user-hash").catch((reason: unknown) => reason);
      expect(error).toBeInstanceOf(Error);
      expect(String(error)).not.toContain(TURN.apiToken);
    }
  });
});

test("coturn credentials expire and are signed with the shared secret", async () => {
  const clock = createTestClock(1_800_000_000_000);
  const coturn = { urls: ["turn:turn.example"], secret: "north" };
  const lease = await createCoturnProvider(coturn, 3600, clock).issue("user-hash");
  const username = "1800003600:user-hash";
  const credential = new Bun.CryptoHasher("sha1", "north").update(username).digest("base64");
  expect(lease.iceServers).toEqual([{ urls: ["turn:turn.example"], username, credential }]);
});
