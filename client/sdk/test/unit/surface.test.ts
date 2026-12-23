import { afterEach, beforeEach, expect, test } from "bun:test";
import { until } from "./support/until.ts";
import { setStage } from "./support/viewer.ts";

let stage: Awaited<ReturnType<typeof setStage>>;
beforeEach(async () => {
  stage = await setStage();
});
afterEach(() => stage.strike());

function press(code: string): Event {
  const event = new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true });
  stage.page.surface.dispatchEvent(event);
  return event;
}

function keysSentTo(peer: typeof stage.host.peer): string[] {
  return peer.control.control.flatMap((message) => (message.type === "key" ? [message.code] : []));
}

test("keeps focus and swallows keys through a reconnect", async () => {
  const { host, page, view } = stage;
  const seen: string[] = [];
  document.addEventListener("keydown", ({ code }) => seen.push(code));
  const viewer = view();
  await viewer.reaches("connected");
  page.surface.focus();
  const resume = Promise.withResolvers<undefined>();
  host.handle = async (request, socket) => {
    await resume.promise;
    await host.offer(request, socket);
  };
  host.peer.become("failed");
  await until(() => host.requests.length === 2, "the retry");
  expect(viewer.session.state.status).toBe("reconnecting");
  expect(document.activeElement).toBe(page.surface);
  expect(page.surface.tabIndex).toBe(0);
  expect(press("KeyB").defaultPrevented).toBe(true);
  resume.resolve(undefined);
  await viewer.reaches("connected");
  press("KeyC");
  expect(keysSentTo(host.peer)).toEqual(["KeyC"]);
  expect(seen).toEqual([]);
});

test("gives the surface back when the session closes", async () => {
  const { page, view } = stage;
  page.surface.style.touchAction = "pan-y";
  const viewer = view();
  await viewer.reaches("connected");
  expect(page.surface.style.touchAction).toBe("none");
  viewer.session.close();
  expect(page.surface.hasAttribute("tabindex")).toBe(false);
  expect(page.surface.style.touchAction).toBe("pan-y");
  expect(press("KeyA").defaultPrevented).toBe(false);
});

test("gives the surface back when a new grant only allows viewing", async () => {
  const { host, page, view } = stage;
  const viewer = view();
  await viewer.reaches("connected");
  host.permissions = ["view"];
  host.peer.become("failed");
  await until(() => host.requests.length === 2, "the retry");
  await viewer.reaches("connected");
  expect(page.surface.hasAttribute("tabindex")).toBe(false);
});

for (const [name, order] of [
  ["older", [0, 1]],
  ["newer", [1, 0]],
] as const) {
  test(`keeps the surface ready when the ${name} of two sessions closes`, async () => {
    const { page, view } = stage;
    page.surface.style.touchAction = "pan-y";
    const older = view();
    await older.reaches("connected");
    const newer = view();
    await newer.reaches("connected");
    const viewers = [older, newer];
    viewers[order[0]]?.session.close();
    expect(page.surface.tabIndex).toBe(0);
    expect(page.surface.style.touchAction).toBe("none");
    viewers[order[1]]?.session.close();
    expect(page.surface.hasAttribute("tabindex")).toBe(false);
    expect(page.surface.style.touchAction).toBe("pan-y");
  });
}
