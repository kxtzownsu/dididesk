import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { highlight } from "../src/embed/highlight.ts";
import { PAGE_SAMPLE } from "../src/embed/samples.ts";

const source = resolve(import.meta.dirname, "../../react/src/use-remote-desktop.ts");

test("the page sample passes exactly the props RemoteDesktop requires", async () => {
  const options = /type UseRemoteDesktopOptions = \{([^}]*)\}/.exec(await Bun.file(source).text());
  const required = [...(options?.[1] ?? "").matchAll(/^\s*(\w+):/gm)].map((match) => match[1]);
  const used = [...PAGE_SAMPLE.matchAll(/^ {2}(\w+)=/gm)].map((match) => match[1]);
  expect(required.length).toBeGreaterThan(0);
  expect(used).toEqual(required);
});

test("highlighting keeps the code intact", () => {
  const tokens = highlight(PAGE_SAMPLE);
  expect(tokens.map(({ text }) => text).join("")).toBe(PAGE_SAMPLE);
  expect(tokens.map(({ kind }) => kind)).toEqual(["plain", "name", "plain", "string", "plain"]);
});
