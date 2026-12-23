import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { highlight } from "../src/embed/highlight.ts";
import { PAGE_SAMPLE, SERVER_SAMPLE } from "../src/embed/samples.ts";
import { environmentLines } from "../src/selfhost/environment.ts";
import { ROUTES } from "../src/routes/attempts.ts";

const repository = resolve(import.meta.dirname, "../../..");
const read = (path: string) => Bun.file(resolve(repository, path)).text();

test("the page sample passes exactly the props RemoteDesktop requires", async () => {
  const source = await read("client/react/src/use-remote-desktop.ts");
  const options = /type UseRemoteDesktopOptions = \{([^}]*)\}/.exec(source)?.[1] ?? "";
  const required = [...options.matchAll(/^\s*(\w+):/gm)].map((match) => match[1]);
  const used = [...PAGE_SAMPLE.matchAll(/^ {6}(\w+)=/gm)].map((match) => match[1]);
  expect(required.length).toBeGreaterThan(0);
  expect(used).toEqual(required);
});

test("the server sample signs the claims a grant needs", async () => {
  const source = await read("shared/grants/src/tokens.ts");
  const claims = /GrantClaims = v\.object\(\{([^}]*)\}/.exec(source)?.[1] ?? "";
  const required = [...claims.matchAll(/^\s*(\w+):/gm)].map((match) => match[1]);
  const used = [...SERVER_SAMPLE.matchAll(/^ {4}(\w+):/gm)].map((match) => match[1]);
  expect(required.length).toBeGreaterThan(0);
  expect(used).toEqual(required);
});

test("highlighting keeps the code intact", () => {
  for (const code of [PAGE_SAMPLE, SERVER_SAMPLE]) {
    const tokens = highlight(code);
    expect(tokens.map(({ text }) => text).join("")).toBe(code);
    expect(tokens[0]).toEqual({ kind: "keyword", text: "import", at: 0 });
  }
});

test("every generated setting exists in the deployment's example file", async () => {
  const example = await read("deploy/.env.example");
  for (const line of environmentLines(new Set(ROUTES))) {
    const [name = ""] = line.split("=");
    expect(example).toMatch(new RegExp(`^${name}=`, "m"));
  }
});

test("routes keep the recommended order and bring only their own settings", () => {
  expect(environmentLines(new Set(["direct", "cloudflare"]))).toEqual([
    "DOMAIN=desk.example.com",
    "OPENDESK_ROUTES=cloudflare,direct",
    "TURN_KEY_ID=your-turn-key-id",
    "TURN_KEY_API_TOKEN=your-turn-key-token",
  ]);
});
