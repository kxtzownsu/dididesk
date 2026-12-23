import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { repository } from "./build.ts";
import { redirectModule } from "./fake-cloudflare.ts";
import { freePort } from "./network.ts";
import { ManagedProcess } from "./process.ts";
import type { RunningServer, ServerLaunch } from "./server.ts";

const worker = join(repository, "server/worker");
const wrangler = join(worker, "node_modules/.bin/wrangler");

type WranglerConfig = Record<string, unknown> & {
  d1_databases: Record<string, unknown>[];
  assets: Record<string, unknown>;
};

function parseJsonWithComments(text: string): WranglerConfig {
  const withoutTrailingCommas = text.replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(withoutTrailingCommas) as WranglerConfig;
}

async function entryPoint({ directory, cloudflareApi }: ServerLaunch): Promise<string> {
  const source = join(worker, "src/index.ts");
  if (!cloudflareApi) return source;
  await writeFile(join(directory, "redirect-cloudflare.ts"), redirectModule(cloudflareApi));
  const entry = join(directory, "entry.ts");
  await writeFile(
    entry,
    [
      `import "./redirect-cloudflare.ts";`,
      `export * from ${JSON.stringify(source)};`,
      `export { default } from ${JSON.stringify(source)};`,
      ``,
    ].join("\n"),
  );
  return entry;
}

async function writeConfig(launch: ServerLaunch): Promise<string> {
  const template = parseJsonWithComments(await readFile(join(worker, "wrangler.jsonc"), "utf8"));
  const { secrets: _secrets, $schema: _schema, ...config } = template;
  const path = join(launch.directory, "wrangler.json");
  await writeFile(
    path,
    JSON.stringify({
      ...config,
      main: await entryPoint(launch),
      assets: { ...template.assets, directory: launch.dashboard },
      d1_databases: template.d1_databases.map((database) => ({
        ...database,
        migrations_dir: join(repository, "server/core/drizzle"),
      })),
      vars: launch.environment,
    }),
  );
  return path;
}

export async function startWorker(launch: ServerLaunch): Promise<RunningServer> {
  const { directory, port, environment } = launch;
  const config = await writeConfig(launch);
  const state = join(directory, "state");
  await mkdir(state);
  const env = {
    CI: "true",
    WRANGLER_SEND_METRICS: "false",
    WRANGLER_LOG_PATH: join(directory, "wrangler-logs"),
    MINIFLARE_REGISTRY_PATH: join(directory, "registry"),
    CLOUDFLARE_CF_FETCH_ENABLED: "false",
  };
  const shared = ["--config", config, "--persist-to", state];
  const migration = new ManagedProcess({
    name: "d1 migrations",
    command: wrangler,
    args: ["d1", "migrations", "apply", "DB", "--local", ...shared],
    cwd: directory,
    env,
  });
  await migration.succeeded(30_000);
  const server = new ManagedProcess({
    name: "wrangler dev",
    command: wrangler,
    args: [
      "dev",
      ...shared,
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--inspector-port",
      String(await freePort()),
      "--show-interactive-dev-session=false",
    ],
    cwd: directory,
    env,
  });
  await server.started(/Ready on http/, 30_000);
  return {
    origin: environment.PUBLIC_ORIGIN as string,
    logs: () => server.logs(),
    stop: () => server.stop(),
  };
}
