import { expect, test } from "bun:test";
import { ManagedProcess } from "./process.ts";

test("stops a process that never becomes ready", async () => {
  const silent = new ManagedProcess({
    name: "silent",
    command: "sh",
    args: ["-c", "echo $$; exec sleep 30"],
  });
  const [pid] = await silent.waitForLine(/^\d+$/, 5000);

  const startup = silent.started(/ready/, 200);

  await expect(startup).rejects.toThrow("no line matched");
  expect(() => process.kill(Number(pid), 0)).toThrow("ESRCH");
});
