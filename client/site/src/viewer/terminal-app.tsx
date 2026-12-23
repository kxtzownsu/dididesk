import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import { FIRST_LINES, run } from "./shell.ts";

const PROMPT = "studio ~ %";

export function TerminalApp() {
  const [lines, setLines] = useState(FIRST_LINES);
  const [input, setInput] = useState("");
  const output = useRef<HTMLDivElement>(null);

  useEffect(() => {
    output.current?.scrollTo({ top: output.current.scrollHeight });
  }, [lines]);

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    setLines(run(lines, input));
    setInput("");
  }

  return (
    <div className="terminal" ref={output}>
      <div role="log">
        {lines.map(({ id, kind, text }) => (
          <p key={id} data-kind={kind}>
            {kind === "command" ? <span className="terminal-prompt">{PROMPT} </span> : null}
            {text}
          </p>
        ))}
      </div>
      <form className="terminal-form" onSubmit={submit}>
        <label className="terminal-prompt" htmlFor="terminal-input">
          {PROMPT}
        </label>
        <input
          id="terminal-input"
          className="terminal-input"
          aria-label="Command for the demo terminal"
          placeholder="type help"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
      </form>
    </div>
  );
}
