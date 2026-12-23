import { fileURLToPath } from "node:url";

export type Asset = { body: string; type: string };
export type WebAssets = Record<"/" | "/app.js" | "/styles.css", Asset>;

function webFile(name: string): string {
  return fileURLToPath(new URL(`web/${name}`, import.meta.url));
}

async function bundleScript(): Promise<string> {
  const { outputs } = await Bun.build({
    entrypoints: [webFile("main.tsx")],
    target: "browser",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const [script] = outputs;
  if (!script) throw new Error("the web app did not build");
  return script.text();
}

export async function buildWebAssets(): Promise<WebAssets> {
  const [page, script, styles] = await Promise.all([
    Bun.file(webFile("index.html")).text(),
    bundleScript(),
    Bun.file(webFile("styles.css")).text(),
  ]);
  return {
    "/": { body: page, type: "text/html; charset=utf-8" },
    "/app.js": { body: script, type: "text/javascript; charset=utf-8" },
    "/styles.css": { body: styles, type: "text/css; charset=utf-8" },
  };
}
