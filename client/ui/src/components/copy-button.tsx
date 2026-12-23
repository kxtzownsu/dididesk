import { Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "./button";
import type { ButtonProps } from "./button";

export type CopyButtonProps = Omit<
  ButtonProps,
  "value" | "children" | "icon" | "loading" | "onClick" | "onCopy"
> & {
  value: string;
  label?: string | undefined;
  onCopy?: (() => void) | undefined;
};

type CopyState = "ready" | "copied" | "failed";

const RESET_MS = 2000;

const ICONS = { ready: Copy, copied: Check, failed: X };

export function CopyButton({
  value,
  label = "Copy",
  onCopy,
  size = "sm",
  ...rest
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("ready");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const settle = (next: CopyState) => {
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("ready"), RESET_MS);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      settle("failed");
      return;
    }
    settle("copied");
    onCopy?.();
  };

  const Icon = ICONS[state];
  const words = { ready: label, copied: "Copied", failed: "Couldn't copy" };
  return (
    <>
      <Button
        {...rest}
        size={size}
        data-copy-state={state}
        icon={<Icon size={14} aria-hidden="true" />}
        onClick={() => void copy()}
      >
        {words[state]}
      </Button>
      <span role="status" className="ui-visually-hidden">
        {state === "ready" ? "" : words[state]}
      </span>
    </>
  );
}
