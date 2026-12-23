import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { json, serve } from "./support/fake-server.ts";
import { button, cleanup, click, field, find, render, see, text, type } from "./support/ui.tsx";

const { ResetPassword } = await import("../src/screens/reset-password.tsx");

const RESET = "POST /api/auth/reset-password";

beforeEach(() => window.history.replaceState(null, "", "/reset-password#test-token"));
afterEach(cleanup);

async function save(): Promise<void> {
  await type(field("New password"), "chosen-test-password");
  await click(button("Save"));
}

describe("choosing a new password", () => {
  test("uses the link's token and takes it out of the address bar", async () => {
    const calls = serve({ [RESET]: () => json({ status: true }) });
    await render(<ResetPassword />);
    expect(window.location.hash).toBe("");
    await save();
    await see("Password changed");
    expect(calls.at(-1)?.body).toEqual({
      token: "test-token",
      newPassword: "chosen-test-password",
    });
    expect(find("a", "Sign in").getAttribute("href")).toBe("/machines");
  });

  test("explains a link that no longer works", async () => {
    serve({ [RESET]: () => json({ code: "INVALID_TOKEN", message: "Invalid token" }, 400) });
    await render(<ResetPassword />);
    await save();
    await see("This link has expired or was already used.");
    expect(button("Save")).toBeDefined();
  });

  test("asks for the whole link when the token is missing", async () => {
    window.history.replaceState(null, "", "/reset-password");
    await render(<ResetPassword />);
    expect(text()).toContain("Open the whole reset link again.");
  });
});
