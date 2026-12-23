import { spawn } from "node:child_process";

const [command = "", ...args] = process.argv.slice(2);
const child = spawn(command, args, { stdio: ["pipe", "inherit", "inherit"] });
let stopping = false;

function killGroup(signal: NodeJS.Signals): void {
  try {
    process.kill(-process.pid, signal);
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code !== "ESRCH" && code !== "EPERM") throw error;
  }
}

function stop(): void {
  if (stopping) return;
  stopping = true;
  killGroup("SIGTERM");
  setTimeout(() => killGroup("SIGKILL"), 3000);
}

process.on("SIGTERM", stop);
process.on("SIGINT", stop);
child.stdin.on("error", stop);
process.stdin.on("end", stop);
process.stdin.on("close", stop);
process.stdin.pipe(child.stdin);

child.on("error", (error) => {
  console.error(`failed to start ${command}: ${error.message}`);
  process.exit(127);
});
child.on("exit", (code, signal) => {
  if (stopping) return;
  console.error(`${command} exited with ${signal ?? String(code)}`);
  stopping = true;
  killGroup("SIGTERM");
  setTimeout(() => process.exit(code ?? 1), 300);
});
