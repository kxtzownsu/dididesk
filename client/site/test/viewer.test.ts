import { describe, expect, test } from "bun:test";
import { frontApp, INITIAL_DESKTOP, reduceDesktop } from "../src/viewer/desktop-state.ts";
import { FIRST_LINES, run } from "../src/viewer/shell.ts";

describe("demo desktop", () => {
  test("a dock button raises, then closes, then reopens an app", () => {
    const toggle = { type: "toggle", app: "files" } as const;
    const raised = reduceDesktop(INITIAL_DESKTOP, toggle);
    expect(frontApp(raised)).toBe("files");
    const closed = reduceDesktop(raised, toggle);
    expect(closed.closed).toEqual(["files"]);
    expect(frontApp(closed)).toBe("terminal");
    expect(frontApp(reduceDesktop(closed, toggle))).toBe("files");
  });

  test("moving a window leaves the others where they are", () => {
    const moved = reduceDesktop(INITIAL_DESKTOP, {
      type: "move",
      app: "render",
      offset: { x: 4, y: -9 },
    });
    expect(moved.offsets).toEqual({ ...INITIAL_DESKTOP.offsets, render: { x: 4, y: -9 } });
  });
});

function answerTo(input: string): string {
  return run([], input).at(-1)?.text ?? "";
}

describe("demo shell", () => {
  test("answers the commands that help lists", () => {
    const commands = answerTo("help").split(", ");
    expect(commands.length).toBeGreaterThan(3);
    for (const command of commands) expect(answerTo(command)).not.toContain("not found");
  });

  test("reads notes, reports unknown commands and clears", () => {
    expect(answerTo("cat renders/notes.txt")).toContain("Friday");
    expect(answerTo("sudo reboot")).toBe("zsh: command not found: sudo");
    expect(run(FIRST_LINES, "clear")).toEqual([]);
  });
});
