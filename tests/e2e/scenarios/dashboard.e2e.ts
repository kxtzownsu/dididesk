import { expect } from "@playwright/test";
import { newCredentials } from "../lib/account.ts";
import { artifacts } from "../lib/build.ts";
import { expectMovingPicture } from "../lib/viewer.ts";
import { test } from "./lab.ts";

test("a new user signs up, pairs a machine and controls it from the dashboard", async ({ lab }) => {
  const server = await lab.server({ routes: ["direct"], dashboard: artifacts().dashboard });
  const host = await lab.host(server);
  const page = await lab.browserPage(server);
  const { email, password } = newCredentials();

  await page.goto(server.origin);
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Name").fill("End to end");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("main").getByRole("link", { name: "Pair a machine" }).click();
  await page.getByLabel("Pairing code").fill(host.pairingCode);
  await page.getByRole("button", { name: "Find machine" }).click();
  await page.getByRole("button", { name: "Pair this machine" }).click();
  await host.ready();
  await page.getByRole("link", { name: "Connect" }).click();
  await expectMovingPicture(page);
  await page.keyboard.press("KeyQ");

  await expect.poll(() => host.events()).toContainEqual(expect.objectContaining({ code: "KeyQ" }));
});
