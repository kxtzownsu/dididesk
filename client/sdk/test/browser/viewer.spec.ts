import { expect, test } from "./harness.ts";

test("plays the host's video over a verified connection", async ({ desk }) => {
  await desk.start();
  await desk.plays();
  const { state, answersVerified, errors, video } = await desk.read();
  expect(state).toEqual({
    status: "connected",
    route: "direct",
    relayed: false,
    canControl: true,
  });
  expect(answersVerified).toBe(1);
  expect(errors).toEqual([]);
  expect(video).toMatchObject({ width: 640, height: 360, muted: true });
  const [red = 0, green = 255, blue = 255] = video.color;
  expect(red).toBeGreaterThan(150);
  expect(green).toBeLessThan(90);
  expect(blue).toBeLessThan(90);
});

test("reports live stats", async ({ desk }) => {
  await desk.start();
  await desk.plays();
  await expect
    .poll(async () => (await desk.read()).stats, { timeout: 10_000 })
    .toMatchObject({ route: "direct", relayed: false, width: 640, height: 360 });
  await expect
    .poll(async () => (await desk.read()).stats?.fps, { timeout: 10_000 })
    .toBeGreaterThan(5);
  const { stats } = await desk.read();
  expect(stats?.kbps).toBeGreaterThan(0);
  expect(stats?.roundTripMs).toBeGreaterThan(0);
  expect(stats?.roundTripMs).toBeLessThan(500);
  expect(stats?.decodeMs).toBeGreaterThan(0);
});

test("delivers mouse, wheel and keyboard input", async ({ desk }) => {
  const { page } = desk;
  await desk.start();
  await desk.plays();
  await page.mouse.move(320, 240);
  await expect
    .poll(async () => (await desk.read()).packets.at(-1))
    .toMatchObject({
      kind: "absolute",
      x: 32_768,
      y: 32_768,
    });
  await page.mouse.move(160, 150);
  await expect
    .poll(async () => (await desk.read()).packets.at(-1))
    .toMatchObject({
      x: 16_384,
      y: 16_384,
    });
  await page.mouse.down();
  await page.mouse.up();
  await page.mouse.down({ button: "right" });
  await page.mouse.up({ button: "right" });
  await page.mouse.wheel(0, 120);
  await page.keyboard.down("Backspace");
  await page.keyboard.down("Backspace");
  await page.keyboard.up("Backspace");
  await page.keyboard.down("KeyW");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect
    .poll(async () => (await desk.read()).control.filter(({ type }) => type === "release"))
    .toHaveLength(1);
  const { control } = await desk.read();
  const at = { x: 16_384, y: 16_384 };
  expect(control.filter(({ type }) => type !== "ping" && type !== "settings")).toEqual([
    { type: "button", button: 0, down: true, ...at },
    { type: "button", button: 0, down: false, ...at },
    { type: "button", button: 2, down: true, ...at },
    { type: "button", button: 2, down: false, ...at },
    { type: "wheel", dx: 0, dy: 120 },
    { type: "key", code: "Backspace", down: true },
    { type: "key", code: "Backspace", down: true },
    { type: "key", code: "Backspace", down: false },
    { type: "key", code: "KeyW", down: true },
    { type: "release" },
  ]);
});

test("switches to relative movement while the pointer is locked", async ({ desk }) => {
  const { page } = desk;
  await desk.start();
  await desk.plays();
  await page.mouse.click(320, 240);
  await page.evaluate(() => document.getElementById("surface")?.requestPointerLock());
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe("surface");
  await page.mouse.move(350, 250);
  await page.mouse.move(400, 260);
  await expect.poll(async () => (await desk.read()).packets.at(-1)?.kind).toBe("relative");
  await page.evaluate(() => document.exitPointerLock());
});

test("sends no input with a view-only grant", async ({ desk }) => {
  await desk.start("/", ["view"]);
  await desk.plays();
  await desk.page.mouse.click(320, 240);
  await desk.page.keyboard.press("KeyA");
  await desk.page.waitForTimeout(300);
  const { state, packets, control } = await desk.read();
  expect(state).toMatchObject({ canControl: false });
  expect(packets).toEqual([]);
  expect(control.filter(({ type }) => type !== "ping" && type !== "settings")).toEqual([]);
});

test("refuses an offer whose fingerprint was swapped", async ({ desk }) => {
  await desk.start("/tampering");
  await desk.reaches("closed");
  await expect.poll(async () => (await desk.read()).ends).toEqual(["tampered"]);
  const { state, states, errors, answersVerified, video } = await desk.read();
  expect(state).toEqual({ status: "closed", reason: "tampered" });
  expect(states).toEqual(["connecting", "closed"]);
  expect(errors).toEqual(["tampered"]);
  expect(answersVerified).toBe(0);
  expect(video.width).toBe(0);
});

test("reconnects after the host's peer connection drops", async ({ desk }) => {
  await desk.start();
  await desk.plays();
  await desk.page.evaluate(() => window.harness.dropPeer());
  await expect.poll(async () => (await desk.read()).answersVerified, { timeout: 15_000 }).toBe(2);
  await desk.plays();
  const { states, errors } = await desk.read();
  expect(states).toEqual(["connecting", "connected", "reconnecting", "reconnecting", "connected"]);
  expect(errors).toEqual(["connection-lost"]);
});

test("tells the host when the viewer closes", async ({ desk }) => {
  await desk.start();
  await desk.plays();
  await desk.page.evaluate(() => window.harness.close());
  await expect.poll(async () => (await desk.read()).ends).toEqual(["viewer-left"]);
  expect((await desk.read()).state).toEqual({ status: "closed", reason: "viewer-left" });
});
