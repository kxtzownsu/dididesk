import { afterEach, beforeEach, expect, test } from "bun:test";
import { defineValue } from "./support/page.ts";
import { setStage } from "./support/viewer.ts";

let stage: Awaited<ReturnType<typeof setStage>>;
beforeEach(async () => {
  stage = await setStage();
});
afterEach(() => stage.strike());

test("starts blocked playback on the end of a tap and reports it once", async () => {
  let isActivated = false;
  let attempts = 0;
  defineValue(stage.page.video, "play", () => {
    attempts += 1;
    return isActivated ? Promise.resolve() : Promise.reject(new Error("needs a gesture"));
  });
  const viewer = stage.view();
  await viewer.reaches("connected");
  await Bun.sleep(1);
  stage.page.fire("document", "pointerdown");
  await Bun.sleep(1);
  isActivated = true;
  stage.page.fire("document", "pointerup");
  await Bun.sleep(1);
  expect(attempts).toBe(3);
  expect(viewer.errors.map(({ code }) => code)).toEqual(["playback-blocked"]);
  stage.page.fire("document", "pointerdown");
  expect(attempts).toBe(3);
});
