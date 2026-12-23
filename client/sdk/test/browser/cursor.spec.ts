import { type Desk, expect, test } from "./harness.ts";

const LAST_COLUMN = 65_535;

function surfaceCursor({ page }: Desk): Promise<string> {
  return page.evaluate(() => {
    const surface = document.getElementById("surface");
    return surface ? getComputedStyle(surface).cursor : "";
  });
}

async function countLayouts({ page }: Desk): Promise<() => Promise<number>> {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Performance.enable");
  const read = async () => {
    const { metrics } = await devtools.send("Performance.getMetrics");
    return metrics.find(({ name }) => name === "LayoutCount")?.value ?? Number.NaN;
  };
  const before = await read();
  return async () => (await read()) - before;
}

test("wears the host's cursor while controlling", async ({ desk }) => {
  const { page } = desk;
  await desk.start();
  await desk.plays();
  await page.mouse.move(320, 240);
  await expect.poll(() => surfaceCursor(desk)).toBe("none");
  await page.evaluate(() => window.harness.showCursor());
  await expect
    .poll(() => surfaceCursor(desk))
    .toMatch(/image-set\(.*data:image\/png.*10 12, default/);
  expect(await desk.colorAt(320, 240)).toBe("picture");
  await page.evaluate(() => window.harness.setCursorMode("hidden"));
  await expect.poll(() => surfaceCursor(desk)).toBe("none");
  await page.mouse.move(320, 20);
  await expect.poll(() => surfaceCursor(desk)).toBe("auto");
  expect((await desk.read()).violations).toEqual([]);
});

test("draws the host's cursor over the picture while watching", async ({ desk }) => {
  const { page } = desk;
  await desk.start("/", ["view"]);
  await desk.plays();
  await page.evaluate(() => {
    window.harness.showCursor();
    window.harness.moveCursor(32_768, 32_768);
  });
  await expect.poll(() => desk.colorAt(320, 240)).toBe("cursor");
  expect(await desk.colorAt(328, 250)).toBe("cursor");
  expect(await desk.colorAt(334, 240)).toBe("picture");
  await page.evaluate((x) => window.harness.moveCursor(x / 4, 32_768), LAST_COLUMN);
  await expect.poll(() => desk.colorAt(160, 240)).toBe("cursor");
  expect(await desk.colorAt(320, 240)).toBe("picture");
  await page.evaluate(() => window.harness.setCursorMode("video"));
  await expect.poll(() => desk.colorAt(160, 240)).toBe("picture");
  expect((await desk.read()).violations).toEqual([]);
});

test("draws the size from the message and nothing outside the video", async ({ desk }) => {
  const { page } = desk;
  await desk.start("/", ["view"]);
  await desk.plays();
  await page.evaluate(() => {
    window.harness.showCursor({ width: 1000, height: 10 });
    window.harness.moveCursor(32_768, 32_768);
  });
  await expect.poll(() => desk.colorAt(320, 230)).toBe("cursor");
  expect(await desk.colorAt(332, 240)).toBe("picture");
  expect(await desk.colorAt(320, 254)).toBe("picture");
  await page.evaluate(() => window.harness.showCursor({ width: 40, height: 48 }, 1));
  await expect.poll(() => desk.colorAt(2, 62)).toBe("cursor");
  expect(await desk.colorAt(638, 418)).toBe("cursor");
  expect(await desk.colorAt(320, 56)).toBe("other");
  expect(await desk.colorAt(320, 424)).toBe("other");
  expect(await desk.colorAt(645, 240)).toBe("other");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.body.clientWidth),
  ).toBe(true);
});

test("clips the cursor under the local pointer to the video", async ({ desk }) => {
  const { page } = desk;
  await desk.start();
  await desk.plays();
  await page.mouse.move(636, 240);
  await page.evaluate(() => window.harness.showCursor());
  await expect.poll(() => desk.colorAt(630, 240)).toBe("cursor");
  expect(await desk.colorAt(642, 240)).toBe("other");
  expect(await surfaceCursor(desk)).toBe("none");
  await page.mouse.move(320, 240);
  await expect.poll(() => surfaceCursor(desk)).toMatch(/image-set/);
  expect(await desk.colorAt(320, 240)).toBe("picture");
});

test("follows a video that is fullscreen by itself", async ({ desk }) => {
  const { page } = desk;
  await desk.start("/", ["view"]);
  await desk.plays();
  await page.evaluate(async () => {
    window.harness.showCursor();
    window.harness.moveCursor(32_768, 32_768);
    await document.querySelector("video")?.requestFullscreen();
  });
  const middle = await page.evaluate(() => ({ x: innerWidth / 2, y: innerHeight / 2 }));
  await expect.poll(() => desk.colorAt(middle.x, middle.y)).toBe("cursor");
  await page.evaluate(() => window.harness.showCursor({ width: 40, height: 48 }, 1));
  const pictureTop = await page.evaluate(() => (innerHeight - (innerWidth * 9) / 16) / 2);
  await expect.poll(() => desk.colorAt(2, Math.ceil(pictureTop) + 3)).toBe("cursor");
  if (pictureTop > 4) expect(await desk.colorAt(2, Math.floor(pictureTop) - 3)).toBe("other");
  await page.evaluate(() => window.harness.showCursor());
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => desk.colorAt(320, 240)).toBe("cursor");
});

test("moves the drawn cursor without laying the page out", async ({ desk }) => {
  const { page } = desk;
  await desk.start("/", ["view"]);
  await desk.plays();
  await page.evaluate(() => {
    window.harness.showCursor();
    window.harness.moveCursor(0, 32_768);
  });
  await expect.poll(() => desk.colorAt(2, 240)).toBe("cursor");
  const layouts = await countLayouts(desk);
  await page.evaluate(async (last) => {
    for (let step = 1; step <= 60; step += 1) {
      window.harness.moveCursor(Math.round((last * step) / 60), 32_768);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, LAST_COLUMN);
  const count = await layouts();
  await expect.poll(() => desk.colorAt(636, 240)).toBe("cursor");
  expect(count).toBeLessThanOrEqual(2);
});

test("leaves nothing behind when it closes", async ({ desk }) => {
  const { page } = desk;
  await desk.start("/", ["view"]);
  await desk.plays();
  await expect.poll(() => page.locator("canvas").count()).toBe(1);
  await page.evaluate(() => window.harness.close());
  await expect.poll(() => page.locator("canvas").count()).toBe(0);
});
