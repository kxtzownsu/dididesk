import { DEVICE_KEY, resetSdk } from "./support/fake-sdk.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { fingerprint, generateSigningKey, signKeyProof } from "@opendesk/grants";
import { json, refusal, serve } from "./support/fake-server.ts";
import { button, cleanup, click, field, render, see, text, type, until } from "./support/ui.tsx";

const { Devices } = await import("../src/screens/settings/devices.tsx");
const { Projects } = await import("../src/screens/settings/projects.tsx");

const OTHER_KEY = "E".repeat(42) + "A";

function devicesServer() {
  return serve({
    "GET /api/devices": () =>
      json([
        { key: DEVICE_KEY, label: "Chrome on macOS", createdAt: 0 },
        { key: OTHER_KEY, label: "Safari on iPad", createdAt: 0 },
      ]),
    [`DELETE /api/devices/${OTHER_KEY}`]: () => new Response(null, { status: 204 }),
  });
}

beforeEach(resetSdk);
afterEach(cleanup);

describe("authorized browsers", () => {
  test("shows the fingerprint of each key", async () => {
    devicesServer();
    await render(<Devices userId="user-1" />);
    await see("Safari on iPad");
    expect(text()).toContain(`Fingerprint ${await fingerprint(OTHER_KEY)}`);
    expect(text()).toContain(`Fingerprint ${await fingerprint(DEVICE_KEY)}`);
  });

  test("warns that removing reaches every Mac, then removes after confirmation", async () => {
    const calls = devicesServer();
    await render(<Devices userId="user-1" />);
    await see("Safari on iPad");
    await click(button("Remove Safari on iPad"));
    await see("removed from this server and from every Mac");
    expect(text()).toContain("when an offline Mac reconnects");
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    await click(button("Remove"));
    await until(() => calls.some((call) => call.method === "DELETE"), "the removal");
  });
});

async function addProject(answer: () => Response) {
  const key = await generateSigningKey();
  const proof = await signKeyProof(key, "https://desk.example.com");
  const calls = serve({ "GET /api/projects": () => json([]), "POST /api/projects": answer });
  await render(<Projects />);
  await type(field("Project name"), "Support portal");
  await type(field("Key proof"), `  ${proof}\n`);
  await click(button("Register project"));
  return { calls, proof };
}

describe("registering a project", () => {
  test("sends the proof and shows the new key's fingerprint", async () => {
    const project = { key: OTHER_KEY, name: "Support portal", createdAt: 0 };
    const { calls, proof } = await addProject(() => json(project, 201));
    await see("Added Support portal.");
    expect(text()).toContain(await fingerprint(OTHER_KEY));
    const sent = calls.find((call) => call.method === "POST");
    expect(sent?.body).toEqual({ proof, name: "Support portal" });
  });

  test("says the proof may have expired", async () => {
    await addProject(() => refusal(400, "bad-request"));
    await see("It may have expired");
  });

  test("says when the key belongs to someone else", async () => {
    await addProject(() => refusal(409, "conflict", "this key is registered to someone else"));
    await see("This key is registered to someone else.");
  });

  test("does not send something that is not a proof", async () => {
    const calls = serve({ "GET /api/projects": () => json([]) });
    await render(<Projects />);
    await type(field("Project name"), "Support portal");
    await type(field("Key proof"), OTHER_KEY);
    await click(button("Register project"));
    await see("Paste the whole proof");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });
});
