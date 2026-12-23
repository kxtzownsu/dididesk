import { afterEach, beforeEach, expect, test } from "bun:test";
import { FakePeerConnection } from "./support/fake-peer.ts";
import { FakeSocket } from "./support/fake-socket.ts";
import { LeakTracker } from "./support/leak-tracker.ts";
import { until } from "./support/until.ts";
import { setStage } from "./support/viewer.ts";

let stage: Awaited<ReturnType<typeof setStage>>;
beforeEach(async () => {
  stage = await setStage();
});
afterEach(() => stage.strike());

test("tells the host, closes everything and ends as viewer-left", async () => {
  const { host, page, view } = stage;
  const viewer = view();
  await viewer.reaches("connected");
  page.surface.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA" }));
  viewer.session.close();
  expect(viewer.session.state).toEqual({ status: "closed", reason: "viewer-left" });
  expect(viewer.states.at(-1)).toEqual({ status: "closed", reason: "viewer-left" });
  expect(viewer.errors).toEqual([]);
  expect(host.ends).toEqual([
    { type: "session.end", sessionId: host.lastRequest.sessionId, attempt: 1, code: "viewer-left" },
  ]);
  expect(host.peer.control.control.at(-1)).toEqual({ type: "release" });
  expect(host.peer.connectionState).toBe("closed");
  expect(host.socket.readyState).toBe(FakeSocket.CLOSED);
  expect(page.video.srcObject).toBeNull();
});

test("leaves no listener, timer or frame behind", async () => {
  const { page, view } = stage;
  const leaks = new LeakTracker([new EventTarget(), page.surface, page.window]);
  try {
    const viewer = view();
    await viewer.reaches("connected");
    page.surface.dispatchEvent(new PointerEvent("pointermove", { isPrimary: true }));
    const types = [...leaks.listeners].map(({ type }) => type);
    expect(types).toContain("message");
    expect(types).toContain("connectionstatechange");
    expect(types).toContain("keydown");
    expect(types).toContain("visibilitychange");
    expect(types).toContain("pagehide");
    expect(leaks.timers.size).toBeGreaterThan(0);
    expect(page.frames.waiting).toBe(1);
    viewer.session.close();
    expect([...leaks.listeners]).toEqual([]);
    expect(leaks.timers.size).toBe(0);
    expect(page.frames.waiting).toBe(0);
    expect(page.surface.hasAttribute("tabindex")).toBe(false);
    expect(page.surface.style.touchAction).toBe("");
  } finally {
    leaks.restore();
  }
});

test("can close while waiting for a grant", async () => {
  const pending = Promise.withResolvers<string>();
  const viewer = stage.view({ getGrant: () => pending.promise });
  await Bun.sleep(5);
  viewer.session.close();
  pending.resolve(await stage.host.getGrant({ viewerKey: "A".repeat(43) }));
  await Bun.sleep(5);
  expect(FakeSocket.opened).toEqual([]);
  expect(viewer.states).toEqual([{ status: "closed", reason: "viewer-left" }]);
});

test("can close in the middle of a route", async () => {
  const { host, view } = stage;
  host.workingRoutes.clear();
  const viewer = view();
  await until(() => host.answers.length === 1, "an answer");
  viewer.session.close();
  await Bun.sleep(600);
  expect(host.requests).toHaveLength(1);
  expect(FakePeerConnection.created.map(({ connectionState }) => connectionState)).toEqual([
    "closed",
  ]);
});

test("survives a listener that closes the session again", async () => {
  const viewer = stage.view();
  await viewer.reaches("connected");
  let calls = 0;
  viewer.session.on("state", () => {
    calls += 1;
    viewer.session.close();
  });
  viewer.session.close();
  viewer.session.close();
  expect(calls).toBe(1);
});

test("stops calling a listener that unsubscribed", async () => {
  const viewer = stage.view();
  const seen: string[] = [];
  const stop = viewer.session.on("state", ({ status }) => seen.push(status));
  await viewer.reaches("connected");
  stop();
  viewer.session.close();
  expect(seen).toEqual(["connecting", "connected"]);
});

test("closes when the page goes away", async () => {
  const viewer = stage.view();
  await viewer.reaches("connected");
  stage.page.fire("window", "pagehide");
  expect(viewer.session.state).toEqual({ status: "closed", reason: "viewer-left" });
});
