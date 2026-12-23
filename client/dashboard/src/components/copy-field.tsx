import { Check, Copy, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

type CopyState = "ready" | "copied" | "failed";

const RESET_MS = 2000;
const ICONS = { ready: Copy, copied: Check, failed: X };
const ANNOUNCEMENTS = { ready: "", copied: "Copied", failed: "Couldn't copy" };

export function CopyField({ label, value }: { label: string; value: string }) {
  const id = useId();
  const [state, setState] = useState<CopyState>("ready");
  const Icon = ICONS[state];

  useEffect(() => {
    if (state === "ready") return;
    const timer = setTimeout(() => setState("ready"), RESET_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          readOnly
          value={value}
          className="font-mono text-xs md:text-xs"
          onClick={(event) => event.currentTarget.select()}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={`Copy ${label.toLowerCase()}`}
            onClick={() => void copy()}
          >
            <Icon aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <span role="status" className="sr-only">
        {ANNOUNCEMENTS[state]}
      </span>
    </Field>
  );
}
