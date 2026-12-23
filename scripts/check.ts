type Task = { name: string; command: string[]; cwd?: string; env?: Record<string, string> };

const goTargets = ["darwin", "linux", "windows"];
const tasks: Task[] = [
  { name: "lint", command: ["bunx", "biome", "ci", "."] },
  { name: "no comments", command: ["bun", "scripts/no-comments.ts"] },
  { name: "typecheck", command: ["bun", "run", "typecheck"] },
  { name: "typescript tests", command: ["bun", "run", "test"] },
  {
    name: "go format",
    command: ["bash", "-c", 'test -z "$(gofmt -l . | tee /dev/stderr)"'],
    cwd: "host",
  },
  { name: "go tests", command: ["go", "test", "./..."], cwd: "host" },
  ...goTargets.map((target) => ({
    name: `go vet ${target}`,
    command: ["go", "vet", "./..."],
    cwd: "host",
    env: target === process.platform ? {} : { GOOS: target, CGO_ENABLED: "0" },
  })),
];

async function run(task: Task) {
  const started = performance.now();
  const child = Bun.spawn(task.command, {
    cwd: task.cwd ?? ".",
    env: { ...process.env, ...task.env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [output, errors, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`${code === 0 ? "pass" : "FAIL"}  ${task.name} (${seconds}s)`);
  return { name: task.name, code, output: `${output}${errors}` };
}

const results = await Promise.all(tasks.map(run));
const failed = results.filter((result) => result.code !== 0);
for (const { name, output } of failed) console.error(`\n--- ${name}\n${output.trim()}`);
process.exit(failed.length === 0 ? 0 : 1);
