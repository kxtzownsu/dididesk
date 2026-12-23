import { expect, type Page } from "@playwright/test";
import type { Host, InjectedEvent } from "../lib/host.ts";
import { test } from "./lab.ts";
import { connectAndWatch, pairedSession } from "./session.ts";

const SURFACE = { width: 960, height: 540 };

function at(x: number, y: number) {
  return {
    type: "move",
    x: expect.closeTo(x / SURFACE.width, 3),
    y: expect.closeTo(y / SURFACE.height, 3),
  };
}

const button = (which: number, down: boolean) => ({ type: "button", button: which, down });
const key = (code: string, down: boolean) => ({ type: "key", code, down });

function recordFrom(host: Host) {
  let seen = 0;
  const unseen = async (): Promise<InjectedEvent[]> => (await host.events()).slice(seen);
  return {
    async expect(wanted: object[]): Promise<void> {
      await expect.poll(unseen).toMatchObject(wanted);
      seen += wanted.length;
    },
    async skip(): Promise<void> {
      seen = (await host.events()).length;
    },
  };
}

async function controllingSession(lab: Parameters<typeof pairedSession>[0]) {
  const server = await lab.server({ routes: ["direct"] });
  const session = await pairedSession(lab, server);
  await connectAndWatch(session.viewer, session.machine);
  await session.viewer.page.locator("#surface").focus();
  return { ...session, page: session.viewer.page, log: recordFrom(session.host) };
}

async function drag(page: Page): Promise<void> {
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(500, 300);
  await page.mouse.up();
}

test("mouse movement, clicks, drags and the wheel arrive at the host", async ({ lab }) => {
  const { page, log } = await controllingSession(lab);

  await page.mouse.move(480, 270);
  await log.expect([at(480, 270)]);

  await page.mouse.down();
  await page.mouse.up();
  await log.expect([at(480, 270), button(0, true), at(480, 270), button(0, false)]);

  await page.mouse.down({ button: "right" });
  await page.mouse.up({ button: "right" });
  await log.expect([at(480, 270), button(2, true), at(480, 270), button(2, false)]);

  await drag(page);
  await log.expect([
    at(100, 100),
    at(100, 100),
    button(0, true),
    at(500, 300),
    at(500, 300),
    button(0, false),
  ]);

  await page.mouse.wheel(40, 120);
  await log.expect([{ type: "wheel", dx: 40, dy: 120 }]);
});

test("keys arrive with their codes and held keys are released when the tab closes", async ({
  lab,
}) => {
  const { page, log } = await controllingSession(lab);

  await page.keyboard.press("Shift+KeyA");
  await log.expect([
    key("ShiftLeft", true),
    key("KeyA", true),
    key("KeyA", false),
    key("ShiftLeft", false),
  ]);
  for (const code of ["Enter", "ArrowLeft", "Digit1", "F5", "Tab"]) {
    await page.keyboard.press(code);
    await log.expect([key(code, true), key(code, false)]);
  }

  await page.mouse.move(200, 200);
  await page.mouse.down();
  await page.keyboard.down("ControlLeft");
  await page.keyboard.down("KeyW");
  await log.expect([
    at(200, 200),
    at(200, 200),
    button(0, true),
    key("ControlLeft", true),
    key("KeyW", true),
  ]);

  await page.close({ runBeforeUnload: true });

  await log.expect(
    expect.arrayContaining([
      expect.objectContaining(key("KeyW", false)),
      expect.objectContaining(key("ControlLeft", false)),
      expect.objectContaining(button(0, false)),
    ]) as object[],
  );
});
