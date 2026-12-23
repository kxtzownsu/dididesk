type Entry = { kind: "command" | "output"; text: string };
export type ShellLine = Entry & { id: number };

const FILES = ["cut-01.mov", "cut-02.mov", "notes.txt"];

const NOTES = "Send the lighthouse cut on Friday.";

export const FIRST_LINES = append(
  [],
  { kind: "command", text: "ls renders" },
  { kind: "output", text: FILES.join("  ") },
);

function append(lines: readonly ShellLine[], ...entries: Entry[]): readonly ShellLine[] {
  const next = (lines.at(-1)?.id ?? 0) + 1;
  return [...lines, ...entries.map((entry, index) => ({ ...entry, id: next + index }))];
}

function answer(command: string): string {
  const [name = "", ...rest] = command.split(/\s+/);
  const argument = rest.join(" ");
  switch (name) {
    case "help":
      return "ls, cat, hostname, whoami, echo, clear";
    case "ls":
      return FILES.join("  ");
    case "cat":
      if (argument.endsWith("notes.txt")) return NOTES;
      return argument ? `cat: ${argument}: not something to read here` : "cat: name a file";
    case "hostname":
      return "studio-mac";
    case "whoami":
      return "you, from a browser";
    case "echo":
      return argument;
    default:
      return `zsh: command not found: ${name}`;
  }
}

export function run(lines: readonly ShellLine[], input: string): readonly ShellLine[] {
  const command = input.trim();
  if (command === "clear") return [];
  const typed: Entry = { kind: "command", text: command };
  if (command === "") return append(lines, typed);
  return append(lines, typed, { kind: "output", text: answer(command) });
}
