import assert from "node:assert/strict";
import { generateSigningKey, randomChallenge } from "@dididesk/grants";
import { Device, Machine, Project } from "@dididesk/protocol";
import * as v from "valibot";
import { expectBody, expectError } from "../support/client.ts";
import {
  addDevice,
  addProject,
  claimPairing,
  createDeviceUser,
  createHost,
  openPairing,
  pairHost,
  projectClient,
  signUp,
} from "../support/people.ts";
import type { Section } from "../support/server.ts";

const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LIMIT = 100;

export const managementSection: Section = ({ describe, test }, server) => {
  describe("machines, devices and projects", () => {
    test("lists, renames and deletes machines for their owner only", async () => {
      const owner = await createDeviceUser(server());
      const stranger = await signUp(server());
      const { machineId, identity } = await pairHost(server(), owner);
      const path = `/api/machines/${machineId}`;
      const [machine] = expectBody(await owner.client.get("/api/machines"), 200, v.array(Machine));
      assert.deepEqual(machine, {
        id: machineId,
        name: "Studio Mac",
        platform: "macos",
        hostKey: identity.hostKey,
        online: false,
        lastSeenAt: null,
      });

      const body = { name: "Mine now" };
      expectError(await stranger.request("PATCH", path, { body }), 404, "not-found");
      expectError(await stranger.delete(path), 404, "not-found");
      assert.deepEqual((await stranger.get("/api/machines")).body, []);

      const renamed = await owner.client.request("PATCH", path, { body: { name: "Office" } });
      assert.equal(expectBody(renamed, 200, Machine).name, "Office");
      assert.equal((await owner.client.delete(path)).status, 204);
      assert.deepEqual((await owner.client.get("/api/machines")).body, []);
    });

    test("registers, relabels and removes devices per account", async () => {
      const { client, key } = await createDeviceUser(server());
      const stranger = await signUp(server());
      const relabelled = { key: key.publicKey, label: "Desk" };
      assert.equal((await client.post("/api/devices", relabelled)).status, 201);
      const devices = expectBody(await client.get("/api/devices"), 200, v.array(Device));
      assert.deepEqual(
        devices.map(({ label }) => label),
        ["Desk"],
      );
      const path = `/api/devices/${key.publicKey}`;
      expectError(await stranger.delete(path), 404, "not-found");
      assert.equal((await client.delete(path)).status, 204);
      assert.deepEqual((await client.get("/api/devices")).body, []);
    });

    test("keeps a project key with the account that registered it", async () => {
      const owner = await signUp(server());
      const stranger = await signUp(server());
      const key = await addProject(owner);
      const stolen = { key: key.publicKey, name: "Stolen" };
      expectError(await stranger.post("/api/projects", stolen), 409, "conflict");
      expectError(await stranger.delete(`/api/projects/${key.publicKey}`), 404, "not-found");
      const projects = expectBody(await owner.get("/api/projects"), 200, v.array(Project));
      assert.deepEqual(
        projects.map(({ name }) => name),
        ["Embed"],
      );
    });

    test("scopes a project to the machines of the token's user", async () => {
      const owner = await signUp(server());
      const key = await addProject(owner);
      const first = await projectClient(server(), key, "customer-1");
      const second = await projectClient(server(), key, "customer-2");
      const { machineId } = await pairHost(server(), first);

      const mine = expectBody(await first.client.get("/api/machines"), 200, v.array(Machine));
      assert.deepEqual(
        mine.map(({ id }) => id),
        [machineId],
      );
      assert.deepEqual((await second.client.get("/api/machines")).body, []);
      assert.deepEqual((await owner.get("/api/machines")).body, []);
      expectError(await second.client.delete(`/api/machines/${machineId}`), 404, "not-found");
    });

    test("refuses project tokens that are unknown, misdirected or used as a user", async () => {
      const owner = await signUp(server());
      const key = await addProject(owner);
      const unknown = await projectClient(server(), await generateSigningKey(), "customer-1");
      expectError(await unknown.client.get("/api/machines"), 401, "unauthorized");
      const elsewhere = await projectClient(server(), key, "customer-1", "https://other.example");
      expectError(await elsewhere.client.get("/api/machines"), 401, "unauthorized");
      const project = await projectClient(server(), key, "customer-1");
      expectError(await project.client.get("/api/devices"), 401, "unauthorized");
      expectError(await project.client.get("/api/projects"), 401, "unauthorized");
    });

    test("removes a project together with its access and machines", async () => {
      const owner = await signUp(server());
      const key = await addProject(owner);
      const project = await projectClient(server(), key, "customer-1");
      const host = await createHost(server());
      const { pairingId } = await openPairing(host);
      assert.equal((await claimPairing(host, project, pairingId)).status, 200);
      assert.equal((await owner.delete(`/api/projects/${key.publicKey}`)).status, 204);
      expectError(await project.client.get("/api/machines"), 401, "unauthorized");
      const again = { key: key.publicKey, name: "Embed" };
      assert.equal((await owner.post("/api/projects", again)).status, 201);
      assert.deepEqual((await project.client.get("/api/machines")).body, []);
      expectError(await claimPairing(host, project, pairingId), 404, "not-found");
    });

    test("only takes keys in their one canonical form", async () => {
      const { client, key } = await createDeviceUser(server());
      const stem = key.publicKey.slice(0, -1);
      const last = BASE64URL.indexOf(key.publicKey.slice(-1));
      const alias = stem + BASE64URL.charAt(last + 1);
      for (const [path, field] of [
        ["/api/devices", "label"],
        ["/api/projects", "name"],
      ] as const) {
        expectError(await client.delete(`${path}/${alias}`), 400, "bad-request");
        const created = await client.post(path, { key: alias, [field]: "Alias" });
        expectError(created, 400, "bad-request");
      }
      const devices = expectBody(await client.get("/api/devices"), 200, v.array(Device));
      assert.equal(devices.length, 1);
    });

    test("caps devices and projects per account, even for simultaneous requests", async () => {
      const client = await signUp(server());
      for (const [path, field] of [
        ["/api/devices", "label"],
        ["/api/projects", "name"],
      ] as const) {
        const keys = Array.from({ length: LIMIT + 5 }, () => randomChallenge());
        const replies = await Promise.all(
          keys.map((key) => client.post(path, { key, [field]: "One of many" })),
        );
        const refused = replies.filter((reply) => reply.status !== 201);
        assert.equal(refused.length, 5);
        for (const reply of refused) expectError(reply, 409, "conflict");
        const [key] = keys.filter((_, index) => replies[index]?.status === 201);
        assert.ok(key);
        const relabelled = await client.post(path, { key, [field]: "Renamed" });
        assert.equal(relabelled.status, 201);
        assert.equal((await client.delete(`${path}/${key}`)).status, 204);
        const next = await client.post(path, { key: randomChallenge(), [field]: "Next" });
        assert.equal(next.status, 201);
      }
    });

    test("keeps other devices when one is removed", async () => {
      const first = await createDeviceUser(server());
      const second = await addDevice(first.client);
      await first.client.delete(`/api/devices/${first.key.publicKey}`);
      const devices = expectBody(await first.client.get("/api/devices"), 200, v.array(Device));
      assert.deepEqual(
        devices.map(({ key }) => key),
        [second.key.publicKey],
      );
    });
  });
};
