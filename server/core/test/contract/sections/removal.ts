import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import {
  addDevice,
  addProject,
  createDeviceUser,
  grantFor,
  type Issuer,
  pairHost,
  projectClient,
  signUp,
} from "../support/people.ts";
import type { Section } from "../support/server.ts";
import { openHost, openRoom, openViewer } from "../support/rooms.ts";
import { SignalingSocket } from "../support/socket.ts";

const RACE_DELAYS_MS = [0, 0, 1, 1, 2, 3, 5, 8];

async function removeDevice(issuer: Issuer): Promise<void> {
  const reply = await issuer.client.delete(`/api/devices/${issuer.key.publicKey}`);
  assert.equal(reply.status, 204, JSON.stringify(reply.body));
}

export const removalSection: Section = ({ describe, test }, server) => {
  describe("removing access", () => {
    test("tells every connected host and disconnects only the removed device", async () => {
      const { issuer: removed, machine, host, viewer } = await openRoom(server());
      const kept = await addDevice(removed.client);
      const { socket: other } = await openHost(server(), await pairHost(server(), removed));
      const { socket: keptViewer } = await openViewer(server(), machine, kept);

      await removeDevice(removed);
      for (const socket of [host, other]) {
        assert.equal((await socket.next("server.revoked")).issuer, removed.key.publicKey);
        await socket.expectNothingPending();
      }
      assert.equal(await viewer.closeCode(), 4001);
      await keptViewer.expectNothingPending();
    });

    test("closes the host with 4001 when its machine or project is removed", async () => {
      const { issuer, machine, host } = await openRoom(server());
      const owner = await signUp(server());
      const key = await addProject(owner);
      const embedded = await pairHost(server(), await projectClient(server(), key, "customer-1"));
      const { socket: embeddedHost, ready } = await openHost(server(), embedded);
      assert.deepEqual(ready.issuers, [key.publicKey]);

      const path = `/api/machines/${machine.machineId}`;
      assert.equal((await issuer.client.delete(path)).status, 204);
      assert.equal((await owner.delete(`/api/projects/${key.publicKey}`)).status, 204);
      assert.deepEqual(
        await Promise.all([host.closeCode(), embeddedHost.closeCode()]),
        [4001, 4001],
      );
    });

    test("leaves a device out of the list when it was removed while the host was offline", async () => {
      const removed = await createDeviceUser(server());
      const machine = await pairHost(server(), removed);
      const kept = await addDevice(removed.client);
      const before = await openHost(server(), machine);
      const both = [removed.key.publicKey, kept.key.publicKey].toSorted();
      assert.deepEqual(before.ready.issuers?.toSorted(), both);
      await before.socket.close();

      await removeDevice(removed);
      const after = await openHost(server(), machine);
      assert.deepEqual(after.ready.issuers, [kept.key.publicKey]);
      await after.socket.expectNothingPending();
    });

    test("never loses a device removal that happens while the host joins", async () => {
      const rounds = await Promise.all(
        RACE_DELAYS_MS.map(async (wait) => {
          const issuer = await createDeviceUser(server());
          const machine = await pairHost(server(), issuer);
          return { wait, issuer, machine };
        }),
      );
      await Promise.all(
        rounds.map(async ({ wait, issuer, machine }) => {
          const removal = delay(wait).then(() => removeDevice(issuer));
          const [{ socket, ready }] = await Promise.all([openHost(server(), machine), removal]);
          assert.ok(ready.issuers);
          if (ready.issuers.includes(issuer.key.publicKey)) {
            assert.equal((await socket.next("server.revoked")).issuer, issuer.key.publicKey);
          }
        }),
      );
    });

    test("never lets a viewer or host in whose access is removed while it joins", async () => {
      const rounds = await Promise.all(
        RACE_DELAYS_MS.map(async (wait) => {
          const issuer = await createDeviceUser(server());
          const { machineId } = await pairHost(server(), issuer);
          const doomed = await pairHost(server(), issuer);
          const grant = await grantFor(issuer.key, machineId);
          return { wait, issuer, machineId, grant, doomed, token: await doomed.token() };
        }),
      );
      await Promise.all(
        rounds.map(async ({ wait, issuer, machineId, grant, doomed, token }) => {
          const viewer = new SignalingSocket(server(), machineId, "viewer", grant);
          const host = new SignalingSocket(server(), doomed.machineId, "host", token);
          await delay(wait);
          await Promise.all([
            removeDevice(issuer),
            issuer.client.delete(`/api/machines/${doomed.machineId}`),
          ]);
          await Promise.all([viewer.closeCode(), host.closeCode()]);
        }),
      );
    });
  });
};
