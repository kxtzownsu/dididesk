import { afterEach, beforeEach, expect, test } from "bun:test";
import type { FakePeerConnection } from "./support/fake-peer.ts";
import { setStage } from "./support/viewer.ts";

let stage: Awaited<ReturnType<typeof setStage>>;
beforeEach(async () => {
  stage = await setStage();
});
afterEach(() => stage.strike());

function interact(): Event {
  const { surface } = stage.page;
  const event = new KeyboardEvent("keydown", { code: "KeyA", cancelable: true });
  surface.dispatchEvent(event);
  surface.dispatchEvent(
    new PointerEvent("pointermove", { isPrimary: true, clientX: 400, clientY: 300 }),
  );
  return event;
}

function inputMessages(peer: FakePeerConnection): string[] {
  return peer.control.control
    .map(({ type }) => type)
    .filter((type) => type !== "ping" && type !== "settings");
}

test("sends input when the grant allows control", async () => {
  await stage.view().reaches("connected");
  expect(interact().defaultPrevented).toBe(true);
  expect(inputMessages(stage.host.peer)).toEqual(["key"]);
  expect(stage.host.peer.pointer.packets).toHaveLength(1);
});

test("sends no input when the grant only allows viewing", async () => {
  stage.host.permissions = ["view"];
  const state = await stage.view().reaches("connected");
  expect(state.canControl).toBe(false);
  expect(interact().defaultPrevented).toBe(false);
  expect(inputMessages(stage.host.peer)).toEqual([]);
  expect(stage.host.peer.pointer.packets).toEqual([]);
});

test("sends no input with viewOnly", async () => {
  const state = await stage.view({ viewOnly: true }).reaches("connected");
  expect(state.canControl).toBe(false);
  interact();
  expect(inputMessages(stage.host.peer)).toEqual([]);
  expect(stage.host.peer.pointer.packets).toEqual([]);
});

test("sends no input after a drop until it is connected again", async () => {
  const viewer = stage.view();
  await viewer.reaches("connected");
  const dropped = stage.host.peer;
  stage.host.isOnline = false;
  dropped.become("failed");
  await viewer.reaches("reconnecting");
  interact();
  expect(inputMessages(dropped)).toEqual([]);
});
