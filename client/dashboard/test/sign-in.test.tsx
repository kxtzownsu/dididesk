import { afterEach, describe, expect, mock, test } from "bun:test";
import { json, serve } from "./support/fake-server.ts";
import { button, cleanup, click, field, render, see, text, type } from "./support/ui.tsx";

const { SignIn } = await import("../src/screens/sign-in.tsx");

async function createAccount(signupStillOpen: boolean) {
  const changed = mock(() => Promise.resolve());
  serve({
    "POST /api/auth/sign-up/email": () => json({ message: "User already exists" }, 422),
    "GET /api/config": () => json({ name: "OpenDesk", routes: [], signup: signupStillOpen }),
  });
  await render(<SignIn name="OpenDesk" signupAllowed onSignupChanged={changed} />);
  await click(button("Create an account"));
  await type(field("Name"), "Robin");
  await type(field("Email"), "robin@example.com");
  await type(field("Password"), "test-password-for-fake-server");
  await click(button("Create account"));
  return changed;
}

afterEach(cleanup);

describe("signing up", () => {
  test("falls back to signing in when sign-up has closed meanwhile", async () => {
    const changed = await createAccount(false);
    await see("Sign-up has closed on this server.");
    expect(button("Sign in")).toBeDefined();
    expect(changed).toHaveBeenCalled();
  });

  test("keeps the form for any other refusal", async () => {
    const changed = await createAccount(true);
    await see("User already exists");
    expect(button("Create account")).toBeDefined();
    expect(text()).not.toContain("Sign-up has closed");
    expect(changed).not.toHaveBeenCalled();
  });

  test("is not offered when the server has it off", async () => {
    await render(
      <SignIn name="OpenDesk" signupAllowed={false} onSignupChanged={() => Promise.resolve()} />,
    );
    expect(text()).not.toContain("Create an account");
  });
});
