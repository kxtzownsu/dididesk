import { join } from "node:path";

export const PUBLIC_ORIGIN = "https://desk.example";
const ENTRY = join(import.meta.dir, "../../src/index.ts");

export type ServerProcess = Awaited<ReturnType<typeof launch>>;

export async function launch(settings: Record<string, string>) {
  const child = Bun.spawn([process.execPath, ENTRY], {
    env: { PATH: process.env.PATH ?? "", HOST: "127.0.0.1", PORT: "0", ...settings },
    stdout: "pipe",
    stderr: "pipe",
  });
  let output = "";
  const decoder = new TextDecoder();
  for await (const chunk of child.stdout.values({ preventCancel: true })) {
    output += decoder.decode(chunk);
    const port = /listening on port (\d+)/.exec(output)?.[1];
    if (port) return { child, url: `http://127.0.0.1:${port}` };
  }
  await child.exited;
  throw new Error(await new Response(child.stderr).text());
}
