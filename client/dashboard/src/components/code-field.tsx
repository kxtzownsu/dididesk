import { Field, Input } from "@opendesk/ui";
import { useLayoutEffect, useRef, useState } from "react";
import { formatCodeInput } from "../lib/code-input.ts";

type CodeFieldProps = {
  label: string;
  hint: string;
  error: string | null;
  value: string;
  onChange: (value: string) => void;
};

export function CodeField({ label, hint, error, value, onChange }: CodeFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState<{ position: number } | null>(null);

  useLayoutEffect(() => {
    if (caret) input.current?.setSelectionRange(caret.position, caret.position);
  }, [caret]);

  return (
    <Field label={label} hint={hint} error={error}>
      <Input
        ref={input}
        mono
        className="code-input"
        value={value}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => {
          const { value: raw, selectionStart } = event.target;
          const edit = formatCodeInput(raw, selectionStart ?? raw.length);
          setCaret({ position: edit.caret });
          onChange(edit.value);
        }}
      />
    </Field>
  );
}
