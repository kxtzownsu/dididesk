import { createScheduledController } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { randomChallenge, randomId } from "@dididesk/grants";
import { schema } from "@dididesk/server";
import { scryptPasswords } from "@dididesk/server/passwords";
import { beforeAll, expect, test } from "vitest";
import worker from "../../src/index.ts";
import { database, migrateDatabase } from "./registry.ts";

const HOUR_MS = 3_600_000;

beforeAll(migrateDatabase);

function pairing(lookup: string, expiresAt: number) {
  return {
    id: randomId(),
    lookup,
    machineId: randomId(),
    hostKey: randomChallenge(),
    name: "Studio Mac",
    platform: "macos" as const,
    hostProof: randomChallenge(),
    pollTokenHash: randomChallenge(),
    expiresAt,
  };
}

test("the scheduled run removes stale pairings and keeps open ones", async () => {
  const now = Date.now();
  const rows = [pairing("AAAAA", now - HOUR_MS), pairing("BBBBB", now + HOUR_MS)];
  await database.insert(schema.pairings).values(rows);
  const controller = createScheduledController({
    scheduledTime: new Date(now),
    cron: "17 * * * *",
  });
  await worker.scheduled(controller, env);
  const kept = await database.select({ lookup: schema.pairings.lookup }).from(schema.pairings);
  expect(kept).toEqual([{ lookup: "BBBBB" }]);
});

test("passwords hash and verify inside the Workers runtime", async () => {
  const hash = await scryptPasswords.hash("hunter2");
  expect(await scryptPasswords.verify({ hash, password: "hunter2" })).toBe(true);
  expect(await scryptPasswords.verify({ hash, password: "hunter3" })).toBe(false);
});

test("a signaling upgrade cannot smuggle its own peer into a room", async () => {
  const machineId = randomId();
  const peer = { role: "host", id: randomId(), machineId, pingedAt: Date.now() };
  const response = await exports.default.fetch(
    `https://dididesk.example/api/signal/${machineId}?role=host`,
    { headers: { upgrade: "websocket", "x-dididesk-peer": JSON.stringify(peer) } },
  );
  expect(response.status).toBe(401);
  await response.text();
  expect(await env.MACHINE_ROOMS.getByName(machineId).hostOnline()).toBe(false);
});
