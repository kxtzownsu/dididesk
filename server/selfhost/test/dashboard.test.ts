import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadDashboard } from "../src/dashboard.ts";
import { temporaryFolder } from "./support/selfhost-server.ts";

let root: string;
let serve: Awaited<ReturnType<typeof loadDashboard>>;

beforeAll(async () => {
  root = await temporaryFolder();
  await mkdir(join(root, "dist/assets"), { recursive: true });
  await writeFile(join(root, "secret.txt"), "outside");
  await writeFile(join(root, "dist/index.html"), "<!doctype html>index");
  await writeFile(join(root, "dist/assets/app-1a2b.js"), "export {}");
  serve = await loadDashboard(join(root, "dist"));
});
afterAll(() => rm(root, { recursive: true }));

async function get(path: string) {
  const response = await serve(new Request(`http://server.test${path}`));
  return {
    text: await response.text(),
    cache: response.headers.get("cache-control"),
  };
}

describe("dashboard files", () => {
  test("caches hashed assets and revalidates the page", async () => {
    expect(await get("/assets/app-1a2b.js")).toEqual({
      text: "export {}",
      cache: "public, max-age=31536000, immutable",
    });
    expect((await get("/")).cache).toBe("no-cache");
  });

  test("falls back to the page for client routes and missing files", async () => {
    for (const path of ["/machines/abc", "/assets/gone.js", "/%"]) {
      expect(await get(path)).toEqual({ text: "<!doctype html>index", cache: "no-cache" });
    }
  });

  test("never reads outside its folder", async () => {
    for (const path of ["/../secret.txt", "/%2e%2e%2fsecret.txt", "/assets/..%2f..%2fsecret.txt"]) {
      expect((await get(path)).text).toBe("<!doctype html>index");
    }
  });

  test("refuses a folder without a built page", async () => {
    await expect(loadDashboard(join(root, "dist/assets"))).rejects.toThrow("no index.html");
    await expect(loadDashboard(join(root, "missing"))).rejects.toThrow("dashboard");
  });
});
