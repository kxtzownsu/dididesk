import assert from "node:assert/strict";
import { sessionOffer, sessionRequest } from "../support/messages.ts";
import { openRoom } from "../support/rooms.ts";
import type { Section } from "../support/server.ts";

export const attemptSection: Section = ({ describe, test }, server) => {
  async function openSecondAttempt() {
    const { host, viewer, grant } = await openRoom(server());
    const first = sessionRequest(grant, "coturn");
    const { sessionId } = first;
    for (const request of [first, { ...first, route: "direct" as const, attempt: 2 }]) {
      viewer.send(request);
      await viewer.next("session.ice");
      await host.next("session.request");
    }
    return { host, viewer, sessionId };
  }

  describe("session attempts", () => {
    test("ignore everything late from an older attempt", async () => {
      const { host, viewer, sessionId } = await openSecondAttempt();
      host.send({ type: "session.end", sessionId, attempt: 1, code: "route-failed" });
      host.send({ type: "session.reject", sessionId, attempt: 1, code: "busy" });
      host.send(sessionOffer(sessionId, 1));
      viewer.send({ type: "session.end", sessionId, attempt: 1, code: "route-failed" });
      viewer.send({ type: "session.candidate", sessionId, attempt: 1, candidate: null });
      await host.expectNothingPending();
      await viewer.expectNothingPending();

      const offer = sessionOffer(sessionId, 2);
      host.send(offer);
      assert.deepEqual(await viewer.next("session.offer"), offer);
      const end = { type: "session.end", sessionId, attempt: 2, code: "viewer-left" } as const;
      viewer.send(end);
      assert.deepEqual(await host.next("session.end"), end);
    });

    test("all end when access is removed", async () => {
      for (const direction of ["host", "viewer"] as const) {
        const room = await openSecondAttempt();
        const { sessionId } = room;
        const sender = room[direction];
        const receiver = direction === "host" ? room.viewer : room.host;
        const end = { type: "session.end", sessionId, attempt: 1, code: "access-removed" } as const;
        sender.send(end);
        assert.deepEqual(await receiver.next("session.end"), end);
        await sender.expectNothingPending();
        room.host.send(sessionOffer(sessionId, 2));
        await room.host.expectNothingPending();
        await room.viewer.expectNothingPending();
      }
    });
  });
};
