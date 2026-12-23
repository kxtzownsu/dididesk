import { type ChildProcess, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

const supervisor = fileURLToPath(new URL("./supervisor.ts", import.meta.url));
const running = new Set<ManagedProcess>();
const STOP_TIMEOUT_MS = 5000;

export type ProcessOptions = {
  name: string;
  command: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string>;
};

type Waiter = { check: () => void; fail: (error: Error) => void };

export class ManagedProcess {
  readonly name: string;
  private readonly child: ChildProcess;
  private readonly output: string[] = [];
  private readonly partial = { stdout: "", stderr: "" };
  private readonly waiters = new Set<Waiter>();
  private readonly exited: Promise<void>;
  private hasExited = false;

  constructor(options: ProcessOptions) {
    this.name = options.name;
    this.child = spawn("bun", [supervisor, options.command, ...options.args], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ["pipe", "pipe", "pipe"],
      detached: true,
    });
    this.child.stdout?.on("data", (chunk) => this.collect("stdout", String(chunk)));
    this.child.stderr?.on("data", (chunk) => this.collect("stderr", String(chunk)));
    this.exited = new Promise((resolve) => {
      this.child.once("close", () => {
        this.hasExited = true;
        running.delete(this);
        for (const waiter of this.waiters) {
          waiter.fail(new Error(`${this.name} exited early\n${this.logs()}`));
        }
        resolve();
      });
    });
    running.add(this);
  }

  logs(): string {
    return this.output.join("\n");
  }

  waitForLine(pattern: RegExp, timeoutMs: number): Promise<RegExpMatchArray> {
    return this.waitFor((line) => line.match(pattern), pattern.source, timeoutMs, 0);
  }

  async started(pattern: RegExp, timeoutMs: number): Promise<RegExpMatchArray> {
    try {
      return await this.waitForLine(pattern, timeoutMs);
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  async request(command: string, isReply: (line: string) => boolean, timeoutMs: number) {
    const from = this.output.length;
    this.child.stdin?.write(`${command}\n`);
    const reply = (line: string) => (isReply(line) ? line : null);
    await this.waitFor(reply, `the reply to ${command}`, timeoutMs, from);
  }

  private waitFor<Result>(
    find: (line: string) => Result | null,
    wanted: string,
    timeoutMs: number,
    from: number,
  ): Promise<Result> {
    return new Promise((resolve, reject) => {
      let scanned = from;
      const finish = () => {
        clearTimeout(timer);
        this.waiters.delete(waiter);
      };
      const waiter: Waiter = {
        check: () => {
          for (; scanned < this.output.length; scanned += 1) {
            const found = find(this.output[scanned] ?? "");
            if (found === null) continue;
            finish();
            resolve(found);
            return;
          }
        },
        fail: (error) => {
          finish();
          reject(error);
        },
      };
      const timer = setTimeout(() => {
        waiter.fail(
          new Error(`${this.name}: no line matched ${wanted} in ${timeoutMs}ms\n${this.logs()}`),
        );
      }, timeoutMs);
      this.waiters.add(waiter);
      waiter.check();
      if (this.hasExited) waiter.fail(new Error(`${this.name} exited early\n${this.logs()}`));
    });
  }

  async succeeded(timeoutMs: number): Promise<void> {
    const timer = setTimeout(() => this.killGroup("SIGKILL"), timeoutMs);
    await this.exited;
    clearTimeout(timer);
    if (this.child.exitCode !== 0) {
      throw new Error(`${this.name} did not finish successfully\n${this.logs()}`);
    }
  }

  async stop(): Promise<void> {
    if (this.hasExited) return;
    this.child.stdin?.end();
    const timer = setTimeout(() => this.killGroup("SIGKILL"), STOP_TIMEOUT_MS);
    await this.exited;
    clearTimeout(timer);
  }

  async kill(): Promise<void> {
    this.killGroup("SIGKILL");
    await this.exited;
  }

  killGroup(signal: NodeJS.Signals): void {
    if (this.hasExited || this.child.pid === undefined) return;
    try {
      process.kill(-this.child.pid, signal);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
    }
  }

  private collect(stream: "stdout" | "stderr", chunk: string): void {
    const lines = (this.partial[stream] + chunk).split("\n");
    this.partial[stream] = lines.pop() ?? "";
    this.output.push(...lines.map((line) => stripVTControlCharacters(line)));
    for (const waiter of this.waiters) waiter.check();
  }
}

process.on("exit", () => {
  for (const child of running) child.killGroup("SIGTERM");
});
