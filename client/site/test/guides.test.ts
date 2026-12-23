import { afterAll, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Window } from "happy-dom";
import { readSiteConfig } from "../site.config.ts";
import { renderPage } from "../src/render.tsx";

const repository = resolve(import.meta.dirname, "../../..");
const site = readSiteConfig({}, false);
const window = new Window();
window.document.body.innerHTML = renderPage("home", site).body;
const links = [...window.document.querySelectorAll("a")].map((link) => link.href);

afterAll(() => window.happyDOM.close());

function endings(start: string): string[] {
  return links.filter((link) => link.startsWith(start)).map((link) => link.slice(start.length));
}

test("every link into the repository points at a file or folder that exists", () => {
  const paths = [
    ...endings(`${site.githubUrl}/blob/main/`),
    ...endings(`${site.githubUrl}/tree/main/`),
  ];
  expect(paths.length).toBeGreaterThan(3);
  for (const path of paths) expect(existsSync(resolve(repository, path))).toBe(true);
});

test("every link into the readme points at one of its headings", async () => {
  const readme = await Bun.file(resolve(repository, "README.md")).text();
  const headings = [...readme.matchAll(/^#+ (.+)$/gm)].map(([, title = ""]) =>
    title.toLowerCase().replaceAll(" ", "-"),
  );
  const anchors = endings(`${site.githubUrl}#`);
  expect(anchors.length).toBeGreaterThan(0);
  for (const anchor of anchors) expect(headings).toContain(anchor);
});
